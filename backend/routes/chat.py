"""Team chat: channels, direct messages, threads and reactions.

Who can see what:
- Clients and the platform Super Admin have no access to chat.
- A public channel is open to everyone in the company.
- A project channel is open to whoever can see that project.
- Private channels and direct messages are open to their members only.
"""
import re
from datetime import datetime, timedelta
from typing import List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import func, or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

import models
from services.billing import require_feature
from app.database import get_db
from core.auth import effective_user_role, get_current_user
from core.tenant_scope import filter_projects_query, is_platform_super_admin
from security.rate_limiter import limiter
from services.notification_service import NotificationService

router = APIRouter(prefix="/chat", tags=["Chat"])

PAGE = 50
ONLINE = timedelta(seconds=30)
KEY = re.compile(r"\b[A-Z][A-Z0-9]{0,9}-\d+\b")
Emoji = Literal["👍", "❤️", "😂", "🎉", "👀", "✅"]


class ChannelCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    private: bool = False
    project_id: Optional[int] = None
    member_ids: List[int] = Field(default_factory=list, max_length=200)


class DirectCreate(BaseModel):
    user_id: int


class MessageCreate(BaseModel):
    content: str = Field(..., min_length=1, max_length=4000)
    parent_id: Optional[int] = None


class ReactionToggle(BaseModel):
    emoji: Emoji


def chat_user(current_user: models.User = Depends(get_current_user),
              db: Session = Depends(get_db)) -> models.User:
    if is_platform_super_admin(current_user) or effective_user_role(current_user) == models.UserRole.CLIENT:
        raise HTTPException(status_code=403, detail="Chat is only for company staff")
    require_feature(db, current_user.tenant_id, "chat")
    return current_user


def _colleagues(db, user):
    """Everyone in the same company who can use chat."""
    return db.query(models.User).filter(
        models.User.tenant_id.is_not_distinct_from(user.tenant_id),
        models.User.role.notin_([models.UserRole.CLIENT, models.UserRole.SUPER_ADMIN]),
    )


def _project_ids(db, user):
    return {row[0] for row in filter_projects_query(db, db.query(models.Project.id), user)}


def _visible(db, user):
    """Every channel this person may open."""
    mine = {row[0] for row in db.query(models.ChatMember.channel_id).filter_by(user_id=user.id)}
    projects = _project_ids(db, user)
    rows = db.query(models.ChatChannel).filter(
        models.ChatChannel.tenant_id.is_not_distinct_from(user.tenant_id)).order_by(models.ChatChannel.id)
    result = []
    for channel in rows:
        if channel.kind == "direct" or channel.private:
            allowed = channel.id in mine
        else:
            allowed = channel.project_id is None or channel.project_id in projects
        if allowed:
            result.append(channel)
    return result


def _channel(db, user, channel_id):
    for channel in _visible(db, user):
        if channel.id == channel_id:
            return channel
    raise HTTPException(status_code=404, detail="Chat not found")


def _audience(db, channel):
    """The people who can read a channel."""
    everyone = _colleagues(db, models.User(tenant_id=channel.tenant_id))
    if channel.kind == "direct" or channel.private:
        ids = db.query(models.ChatMember.user_id).filter_by(channel_id=channel.id)
        return everyone.filter(models.User.id.in_(ids)).all()
    if channel.project_id:  # its members, plus company admins who see every project
        team = db.query(models.ProjectMember.user_id).filter_by(project_id=channel.project_id)
        everyone = everyone.filter(or_(models.User.id.in_(team),
                                       models.User.role == models.UserRole.COMPANY_ADMIN))
    return everyone.all()


def _member(db, channel_id, user_id):
    row = db.get(models.ChatMember, (channel_id, user_id))
    if not row:
        row = models.ChatMember(channel_id=channel_id, user_id=user_id, last_read_id=0)
        db.add(row)
        db.flush()
    return row


def _mark_read(db, user, channel_id):
    latest = db.query(func.max(models.ChatMessage.id)).filter_by(channel_id=channel_id).scalar() or 0
    row = db.get(models.ChatMember, (channel_id, user.id))
    if row and row.last_read_id >= latest:
        return
    try:
        _member(db, channel_id, user.id).last_read_id = latest
        db.commit()
    except IntegrityError:  # another tab of the same person got there first
        db.rollback()


def _tickets(db, user, messages):
    """Cards for the ticket keys mentioned, only for tickets the reader may see."""
    keys = {key for m in messages for key in KEY.findall(m.content)}
    if not keys:
        return {}
    projects = _project_ids(db, user)
    found = {}
    for kind, model in (("task", models.Task), ("bug", models.Comment)):
        for row in db.query(model).filter(model.key.in_(keys), model.project_id.in_(projects)):
            status = row.status if kind == "task" else (row.board_status if row.sprint_id else row.status)
            assignee = row.assigned_to if kind == "task" else row.in_progress_by
            person = db.get(models.User, assignee) if assignee else None
            found[row.key] = {"key": row.key, "type": kind,
                              "title": row.title if kind == "task" else (row.bug_title or "Bug"),
                              "status": getattr(status, "value", status),
                              "assignee": person.name if person else None}
    return found


def _serialize(db, user, messages):
    ids = [m.id for m in messages]
    authors = {u.id: u.name for u in db.query(models.User).filter(
        models.User.id.in_({m.user_id for m in messages}))}
    reactions = {}
    for r in db.query(models.ChatReaction).filter(models.ChatReaction.message_id.in_(ids)):
        entry = reactions.setdefault(r.message_id, {}).setdefault(r.emoji, {"emoji": r.emoji, "count": 0, "mine": False})
        entry["count"] += 1
        entry["mine"] = entry["mine"] or r.user_id == user.id
    Message = models.ChatMessage
    replies = {parent: (count, last) for parent, count, last in db.query(
        Message.parent_id, func.count(Message.id), func.max(Message.created_at))
        .filter(Message.parent_id.in_(ids)).group_by(Message.parent_id)}
    cards = _tickets(db, user, messages)
    admin = effective_user_role(user) == models.UserRole.COMPANY_ADMIN
    return [{
        "id": m.id, "parent_id": m.parent_id, "content": m.content,
        "user_id": m.user_id, "author": authors.get(m.user_id, "Former user"),
        "created_at": m.created_at.isoformat() + "Z",
        "reactions": list(reactions.get(m.id, {}).values()),
        "reply_count": replies.get(m.id, (0, None))[0],
        "last_reply_at": replies[m.id][1].isoformat() + "Z" if m.id in replies else None,
        "tickets": [cards[key] for key in dict.fromkeys(KEY.findall(m.content)) if key in cards],
        "can_delete": m.user_id == user.id or admin,
    } for m in messages]


def _channel_info(db, user, channel):
    info = {"id": channel.id, "kind": channel.kind, "name": channel.name, "private": channel.private,
            "project_id": channel.project_id, "project": None}
    if channel.project_id:
        project = db.get(models.Project, channel.project_id)
        info["project"] = project.title if project else None
    members = _audience(db, channel)
    info["members"] = [{"id": p.id, "name": p.name} for p in members]
    if channel.kind == "direct":
        others = [p for p in members if p.id != user.id]
        info["name"] = others[0].name if others else "Former user"
    return info


@router.get("/overview")
@limiter.exempt  # the chat screen asks every few seconds
def overview(db: Session = Depends(get_db), user: models.User = Depends(chat_user)):
    """The left-hand list: channels, people and unread counts."""
    Channel, Message = models.ChatChannel, models.ChatMessage
    try:
        presence = db.get(models.ChatPresence, user.id)
        if presence:
            presence.seen_at = datetime.utcnow()
        else:
            db.add(models.ChatPresence(user_id=user.id, seen_at=datetime.utcnow()))
        if not db.query(Channel.id).filter(Channel.tenant_id.is_not_distinct_from(user.tenant_id),
                                           Channel.kind == "channel").first():
            db.add(Channel(tenant_id=user.tenant_id, name="general"))
        db.commit()
    except IntegrityError:
        db.rollback()

    channels = _visible(db, user)
    read = dict(db.query(models.ChatMember.channel_id, models.ChatMember.last_read_id)
                .filter_by(user_id=user.id))
    unread = {}
    for channel in channels:
        unread[channel.id] = db.query(func.count(Message.id)).filter(
            Message.channel_id == channel.id, Message.id > read.get(channel.id, 0),
            Message.user_id.is_distinct_from(user.id)).scalar()

    people = _colleagues(db, user).filter(models.User.id != user.id).order_by(models.User.name).all()
    online = {row[0] for row in db.query(models.ChatPresence.user_id).filter(
        models.ChatPresence.seen_at > datetime.utcnow() - ONLINE)}
    directs = {c.dm_key: c.id for c in channels if c.kind == "direct"}
    result = []
    for person in people:
        channel_id = directs.get(_dm_key(user.id, person.id))
        result.append({"id": person.id, "name": person.name, "role": effective_user_role(person).value,
                       "online": person.id in online, "channel_id": channel_id,
                       "unread": unread.get(channel_id, 0)})
    return {
        "channels": [{"id": c.id, "name": c.name, "private": c.private, "project_id": c.project_id,
                      "unread": unread[c.id]} for c in channels if c.kind == "channel"],
        "people": result,
        "projects": [{"id": p.id, "title": p.title} for p in filter_projects_query(
            db, db.query(models.Project), user).order_by(models.Project.title)],
    }


def _dm_key(a, b):
    return f"{min(a, b)}-{max(a, b)}"


@router.post("/channels")
def create_channel(body: ChannelCreate, db: Session = Depends(get_db),
                   user: models.User = Depends(chat_user)):
    name = "-".join(body.name.strip().lower().lstrip("#").split())
    if not name:
        raise HTTPException(status_code=400, detail="Give the channel a name")
    if body.project_id and body.project_id not in _project_ids(db, user):
        raise HTTPException(status_code=404, detail="Project not found")
    Channel = models.ChatChannel
    if db.query(Channel.id).filter(Channel.tenant_id.is_not_distinct_from(user.tenant_id),
                                   Channel.kind == "channel", Channel.name == name).first():
        raise HTTPException(status_code=400, detail="There is already a channel with that name")
    wanted = set(body.member_ids) | {user.id}
    if body.private:
        known = {p.id for p in _colleagues(db, user)}
        if wanted - known:
            raise HTTPException(status_code=400, detail="Only people in your company can be added")
    channel = Channel(tenant_id=user.tenant_id, name=name, private=body.private,
                      project_id=None if body.private else body.project_id)
    db.add(channel)
    db.flush()
    if body.private:
        for user_id in wanted:
            _member(db, channel.id, user_id)
    db.commit()
    return {"id": channel.id}


@router.post("/direct")
def open_direct(body: DirectCreate, db: Session = Depends(get_db),
                user: models.User = Depends(chat_user)):
    if body.user_id == user.id or not _colleagues(db, user).filter(models.User.id == body.user_id).first():
        raise HTTPException(status_code=404, detail="Person not found")
    key = _dm_key(user.id, body.user_id)
    Channel = models.ChatChannel
    query = db.query(Channel).filter(Channel.tenant_id.is_not_distinct_from(user.tenant_id),
                                     Channel.dm_key == key)
    channel = query.first()
    if not channel:
        try:
            channel = Channel(tenant_id=user.tenant_id, kind="direct", private=True, dm_key=key)
            db.add(channel)
            db.flush()
            _member(db, channel.id, user.id)
            _member(db, channel.id, body.user_id)
            db.commit()
        except IntegrityError:  # both people opened it at once
            db.rollback()
            channel = query.one()
    return {"id": channel.id}


@router.get("/channels/{channel_id}/messages")
@limiter.exempt
def list_messages(channel_id: int, before: Optional[int] = None, db: Session = Depends(get_db),
                  user: models.User = Depends(chat_user)):
    channel = _channel(db, user, channel_id)
    query = db.query(models.ChatMessage).filter_by(channel_id=channel_id, parent_id=None)
    if before:
        query = query.filter(models.ChatMessage.id < before)
    rows = query.order_by(models.ChatMessage.id.desc()).limit(PAGE + 1).all()
    if not before:
        _mark_read(db, user, channel_id)
    return {"channel": _channel_info(db, user, channel), "has_more": len(rows) > PAGE,
            "messages": _serialize(db, user, rows[:PAGE][::-1])}


def _message(db, user, message_id):
    message = db.get(models.ChatMessage, message_id)
    if not message:
        raise HTTPException(status_code=404, detail="Message not found")
    _channel(db, user, message.channel_id)
    return message


@router.get("/messages/{message_id}/thread")
@limiter.exempt
def thread(message_id: int, db: Session = Depends(get_db), user: models.User = Depends(chat_user)):
    root = _message(db, user, message_id)
    replies = db.query(models.ChatMessage).filter_by(parent_id=root.id).order_by(models.ChatMessage.id).all()
    serialized = _serialize(db, user, [root, *replies])
    return {"root": serialized[0], "replies": serialized[1:]}


@router.post("/channels/{channel_id}/messages")
@limiter.limit("60/minute")
async def post_message(request: Request, channel_id: int, body: MessageCreate,
                       db: Session = Depends(get_db), user: models.User = Depends(chat_user)):
    channel = _channel(db, user, channel_id)
    content = body.content.strip()
    if not content:
        raise HTTPException(status_code=400, detail="Write something first")
    if body.parent_id:
        parent = db.get(models.ChatMessage, body.parent_id)
        if not parent or parent.channel_id != channel.id or parent.parent_id:
            raise HTTPException(status_code=400, detail="You cannot reply to that message")
    message = models.ChatMessage(channel_id=channel.id, user_id=user.id,
                                 parent_id=body.parent_id, content=content)
    db.add(message)
    db.commit()
    _mark_read(db, user, channel.id)
    result = _serialize(db, user, [message])[0]
    await _notify(db, user, channel, content)
    return result


async def _notify(db, sender, channel, content):
    """Ring the bell for people who are mentioned, or who get a direct message while away."""
    lowered = content.lower()
    away_since = datetime.utcnow() - ONLINE
    for person in _audience(db, channel):
        if person.id == sender.id:
            continue
        mentioned = re.search(rf"@{re.escape(person.name.lower())}(?!\w)", lowered)
        if not mentioned:
            if channel.kind != "direct":
                continue
            presence = db.get(models.ChatPresence, person.id)
            if presence and presence.seen_at > away_since:
                continue
        where = "a direct message" if channel.kind == "direct" else f"#{channel.name}"
        title = f"{sender.name} mentioned you in {where}" if mentioned else f"New message from {sender.name}"
        await NotificationService.create_notification(
            db, person.id, models.NotificationType.MENTION, title[:255], content[:200])


@router.delete("/messages/{message_id}")
def delete_message(message_id: int, db: Session = Depends(get_db), user: models.User = Depends(chat_user)):
    message = _message(db, user, message_id)
    if message.user_id != user.id and effective_user_role(user) != models.UserRole.COMPANY_ADMIN:
        raise HTTPException(status_code=403, detail="You can only delete your own messages")
    db.query(models.ChatMessage).filter_by(id=message.id).delete()  # replies go with it
    db.commit()
    return {"ok": True}


@router.post("/messages/{message_id}/reactions")
def react(message_id: int, body: ReactionToggle, db: Session = Depends(get_db),
          user: models.User = Depends(chat_user)):
    message = _message(db, user, message_id)
    existing = db.get(models.ChatReaction, (message.id, user.id, body.emoji))
    if existing:
        db.delete(existing)
    else:
        db.add(models.ChatReaction(message_id=message.id, user_id=user.id, emoji=body.emoji))
    db.commit()
    return _serialize(db, user, [message])[0]
