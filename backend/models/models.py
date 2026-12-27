from sqlalchemy import Column, Integer, String, Date, DateTime, Numeric, Boolean, ForeignKey, Text, Enum as SQLEnum, UniqueConstraint, JSON
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import relationship
from datetime import datetime
import enum

Base = declarative_base()

# ---------------- Enums ---------------- #
class UserRole(str, enum.Enum):
    SUPER_ADMIN = "SUPER_ADMIN"
    COMPANY_ADMIN = "COMPANY_ADMIN"
    SCRUM_MASTER = "scrum_master"
    PROJECT_MANAGER = "PROJECT_MANAGER"
    PRODUCT_OWNER = "product_owner"
    DEVELOPER = "developer"
    TESTER = "tester"
    CLIENT = "client"   # 🆕 Add this line

    @classmethod
    def _missing_(cls, value):
        """Coerce legacy DB values (admin / ADMIN) after enum renames."""
        if value is None:
            return None
        key = str(value).strip()
        if key.upper() == "ADMIN":
            return cls.COMPANY_ADMIN
        if key.lower() == "project_manager":
            return cls.PROJECT_MANAGER
        upper_aliases = {
            "SCRUM_MASTER": cls.SCRUM_MASTER,
            "PRODUCT_OWNER": cls.PRODUCT_OWNER,
            "PROJECT_MANAGER": cls.PROJECT_MANAGER,
            "COMPANY_ADMIN": cls.COMPANY_ADMIN,
            "DEVELOPER": cls.DEVELOPER,
            "TESTER": cls.TESTER,
            "CLIENT": cls.CLIENT,
            "SUPER_ADMIN": cls.SUPER_ADMIN,
        }
        u = key.upper().replace(" ", "_")
        if u in upper_aliases:
            return upper_aliases[u]
        return None

# class TaskStatus(str, enum.Enum):
#     TODO = "todo"
#     IN_PROGRESS = "in_progress"
#     READY_FOR_TESTING = "ready_for_testing"
#     TESTING = "testing"
#     BUG_REPORTED = "bug_reported"
#     COMPLETED = "completed"
class TaskStatus(str, enum.Enum):
    TODO = "todo"
    IN_PROGRESS = "in_progress"
    DEPLOYMENT = "deployment"  # 🆕 ADD THIS
    READY_FOR_TESTING = "ready_for_testing"
    TESTING_FAILED = "testing_failed"  # 🆕 ADD THIS
    TESTING = "testing"
    PRODUCTION = "production"  # 🆕 ADD THIS
    BUG_REPORTED = "bug_reported"
    COMPLETED = "completed"
class TaskType(str, enum.Enum):
    DEVELOPMENT = "development"
    TESTING = "testing"
    BUG_FIX = "bug_fix"

class BacklogStatus(str, enum.Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
# ---------------- Notification Enums ---------------- #
class NotificationType(str, enum.Enum):
    TASK_ASSIGNED = "task_assigned"
    TASK_UPDATED = "task_updated"
    TASK_COMPLETED = "task_completed"
    BUG_REPORTED = "bug_reported"
    BUG_FIXED = "bug_fixed"
    SPRINT_STARTED = "sprint_started"
    SPRINT_ENDING = "sprint_ending"
    SPRINT_COMPLETED = "sprint_completed"
    FEEDBACK_RECEIVED = "feedback_received"
    COMMENT_ADDED = "comment_added"
    USER_STORY_APPROVED = "user_story_approved"
    USER_STORY_REJECTED = "user_story_rejected"
    DEADLINE_APPROACHING = "deadline_approaching"
    MENTION = "mention"
    PROJECT_CREATED = "project_created"
    # Task testing flow
    TASK_READY_FOR_TESTING = "task_ready_for_testing"
    TASK_TESTING_FAILED = "task_testing_failed"
    TASK_TEST_COMPLETED = "task_test_completed"
    # Bug testing flow
    BUG_READY_FOR_TESTING = "bug_ready_for_testing"
    BUG_TESTING_FAILED = "bug_testing_failed"
    BUG_TEST_COMPLETED = "bug_test_completed"
    # 🆕 Production deployment
    TASK_IN_PRODUCTION = "task_in_production"
    BUG_IN_PRODUCTION = "bug_in_production"


# ---------------- Tenant (organization / client) ---------------- #
class Tenant(Base):
    __tablename__ = "tenants"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    users = relationship("User", back_populates="tenant")
    projects = relationship("Project", back_populates="tenant")
    teams = relationship("Team", back_populates="tenant")


# ---------------- User ---------------- #
class BillingAccount(Base):
    """A company that pays through the app. Companies without one are not billed."""
    __tablename__ = "billing_accounts"

    tenant_id = Column(Integer, ForeignKey("tenants.id", ondelete="CASCADE"), primary_key=True)
    trial_ends_at = Column(DateTime, nullable=False)
    paid_until = Column(DateTime, nullable=True)
    # The subscription the customer has authorised.
    subscription_id = Column(String(64), nullable=True, index=True)
    status = Column(String(20), nullable=True)
    seats = Column(Integer, nullable=True)
    plan = Column(String(10), nullable=True)  # basic or premium
    cancel_requested = Column(Boolean, default=False, nullable=False)
    # A subscription waiting for the customer to authorise it on Razorpay.
    checkout_id = Column(String(64), nullable=True, index=True)
    checkout_seats = Column(Integer, nullable=True)
    checkout_plan = Column(String(10), nullable=True)
    checkout_url = Column(String(300), nullable=True)


class BillingEvent(Base):
    """Payment notifications already handled, so that a repeat changes nothing."""
    __tablename__ = "billing_events"

    id = Column(String(100), primary_key=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class PendingSignup(Base):
    """A sign-up waiting for its email address to be confirmed."""
    __tablename__ = "pending_signups"

    email = Column(String(100), primary_key=True)
    company = Column(String(200), nullable=False)
    name = Column(String(100), nullable=False)
    token_hash = Column(String(64), nullable=False, unique=True)
    expires_at = Column(DateTime, nullable=False)


class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(100), unique=True, index=True, nullable=False)
    password = Column(String(255), nullable=False)
    role = Column(SQLEnum(UserRole), default=UserRole.DEVELOPER, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    bio = Column(Text, nullable=True)
    phone = Column(String(20), nullable=True)
    team_name = Column(String(255), nullable=True)  # Add this line
    active_jtis = Column(JSON, default=list, nullable=False, server_default='[]')
    must_change_password = Column(Boolean, default=False, nullable=False, server_default='false')
    # 🆕 Account locking fields
    failed_login_attempts = Column(Integer, default=0)
    account_locked_until = Column(DateTime, nullable=True)  
    last_failed_login = Column(DateTime, nullable=True)
    tenant_id = Column(Integer, ForeignKey("tenants.id"), nullable=True, index=True)
    is_super_admin = Column(Boolean, default=False, nullable=False)
    # Relationships
    tenant = relationship("Tenant", back_populates="users")
    owned_projects = relationship("Project", back_populates="owner", foreign_keys="Project.owner_id")
    assigned_tasks = relationship("Task", back_populates="assigned_user", foreign_keys="Task.assigned_to")
    created_tasks = relationship("Task", back_populates="creator", foreign_keys="Task.created_by")

    comments = relationship(
        "Comment",
        foreign_keys="Comment.user_id",
        back_populates="user",
        cascade="all, delete-orphan"
    )

    approved_user_stories = relationship(
        "UserStory",
        foreign_keys="UserStory.approved_by",
        back_populates="approver"
    )
    feedbacks = relationship("Feedback", back_populates="client")
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")
    project_memberships = relationship(
        "ProjectMember",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    team_memberships = relationship(
        "TeamMember",
        back_populates="user",
        cascade="all, delete-orphan",
    )


# ---------------- Project ---------------- #
class Project(Base):
    __tablename__ = "projects"
    
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(200), nullable=False)
    key = Column(String(10), nullable=True)  # prefix of ticket keys, e.g. SHOP
    ticket_counter = Column(Integer, default=0, nullable=False, server_default="0")
    description = Column(Text)
    owner_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    client_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    tenant_id = Column(Integer, ForeignKey("tenants.id"), nullable=True, index=True)

    start_date = Column(DateTime, nullable=False)
    end_date = Column(DateTime)
    status = Column(String(50), default="active")
    created_at = Column(DateTime, default=datetime.utcnow)

    # Environment & repository setup
    dev_url = Column(String(500), nullable=True)
    uat_url = Column(String(500), nullable=True)
    git_frontend = Column(String(200), nullable=True)
    git_middle_tier = Column(String(200), nullable=True)
    git_db = Column(String(200), nullable=True)

    # Optional project lifecycle documents (stored paths under uploads/projects/)
    requirements_file = Column(String(500), nullable=True)
    analysis_output_file = Column(String(500), nullable=True)
    analysis_questions_file = Column(String(500), nullable=True)
    design_sad_file = Column(String(500), nullable=True)
    design_file2 = Column(String(500), nullable=True)
    design_db_erd_file = Column(String(500), nullable=True)
    
    # Relationships
    owner = relationship("User", back_populates="owned_projects", foreign_keys=[owner_id])
    tenant = relationship("Tenant", back_populates="projects")
    tasks = relationship("Task", back_populates="project", cascade="all, delete-orphan")
    sprints = relationship("Sprint", back_populates="project", cascade="all, delete-orphan")
    # product_backlogs = relationship("UserStory", back_populates="project", cascade="all, delete-orphan")
    user_stories = relationship("UserStory", back_populates="project", cascade="all, delete-orphan")
    features = relationship("Feature", back_populates="project", cascade="all, delete-orphan")
    epics = relationship("Epic", back_populates="project", cascade="all, delete-orphan")
    feedbacks = relationship("Feedback", back_populates="project")
    notifications = relationship("Notification", back_populates="project", cascade="all, delete-orphan")
    memberships = relationship(
        "ProjectMember",
        back_populates="project",
        cascade="all, delete-orphan",
    )
    team_links = relationship(
        "ProjectTeam",
        back_populates="project",
        cascade="all, delete-orphan",
    )


class ProjectMember(Base):
    """Users explicitly assigned to a project (visibility + collaboration scope)."""

    __tablename__ = "project_members"

    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)

    project = relationship("Project", back_populates="memberships")
    user = relationship("User", back_populates="project_memberships")


class Team(Base):
    """Named group of users within a tenant (assignable to projects)."""

    __tablename__ = "teams"
    __table_args__ = (UniqueConstraint("tenant_id", "name", name="uq_teams_tenant_name"),)

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    tenant_id = Column(Integer, ForeignKey("tenants.id"), nullable=False, index=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    tenant = relationship("Tenant", back_populates="teams")
    members = relationship(
        "TeamMember",
        back_populates="team",
        cascade="all, delete-orphan",
    )
    project_links = relationship(
        "ProjectTeam",
        back_populates="team",
        cascade="all, delete-orphan",
    )


class TeamMember(Base):
    __tablename__ = "team_members"

    team_id = Column(Integer, ForeignKey("teams.id", ondelete="CASCADE"), primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)

    team = relationship("Team", back_populates="members")
    user = relationship("User", back_populates="team_memberships")


class ProjectTeam(Base):
    """Associates projects with teams (membership expanded into project_members)."""

    __tablename__ = "project_teams"

    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), primary_key=True)
    team_id = Column(Integer, ForeignKey("teams.id", ondelete="CASCADE"), primary_key=True)

    project = relationship("Project", back_populates="team_links")
    team = relationship("Team", back_populates="project_links")


# ---------------- Sprint ---------------- #
class Sprint(Base):
    __tablename__ = "sprints"
    
    # id = Column(Integer, primary_key=True, index=True)
    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(String(200), nullable=False)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    goal = Column(Text)
    start_date = Column(DateTime, nullable=False)
    end_date = Column(DateTime, nullable=False)
    status = Column(String(50), default="planning")  # planning, active, completed
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Relationships
    project = relationship("Project", back_populates="sprints")
    tasks = relationship("Task", back_populates="sprint")
    sprint_backlog_items = relationship("SprintBacklog", back_populates="sprint", cascade="all, delete-orphan")
    feedbacks = relationship("Feedback", back_populates="sprint")
    bugs = relationship("Comment", back_populates="sprint")
    notifications = relationship("Notification", back_populates="sprint", cascade="all, delete-orphan")


class SprintBacklog(Base):
    __tablename__ = "sprint_backlog"

    id = Column(Integer, primary_key=True, index=True)
    sprint_id = Column(Integer, ForeignKey("sprints.id"), nullable=False)
    user_story_id = Column(Integer, ForeignKey("user_stories.id"), nullable=False)

    added_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    status = Column(String(20), default="todo")
    added_at = Column(DateTime, default=datetime.utcnow)

    sprint = relationship("Sprint", back_populates="sprint_backlog_items")
    user_story = relationship("UserStory", back_populates="sprint_backlog_items")
    added_by_user = relationship("User")

# ---------------- Task ---------------- #
class Task(Base):
    __tablename__ = "tasks"
    
    id = Column(Integer, primary_key=True, index=True)
    key = Column(String(30), nullable=True, index=True)
    labels = Column(JSON, default=list, nullable=False, server_default="[]")
    title = Column(String(200), nullable=False)
    description = Column(Text)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    sprint_id = Column(Integer, ForeignKey("sprints.id"))
    # backlog_id = Column(Integer, ForeignKey("product_backlog.id"), nullable=True)
    assigned_to = Column(Integer, ForeignKey("users.id"))
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    type = Column(SQLEnum(TaskType), default=TaskType.DEVELOPMENT, nullable=False)
    status = Column(SQLEnum(TaskStatus), default=TaskStatus.TODO, nullable=False)
    priority = Column(String(20), default="medium")
    story_points = Column(Integer)
    estimated_hours = Column(Integer)
    actual_hours = Column(Integer)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    completed_at = Column(DateTime)
    due_date = Column(Date)
    user_story_id = Column(Integer, ForeignKey("user_stories.id"), nullable=True)

    user_story = relationship("UserStory", back_populates="tasks")

    # Relationships
    project = relationship("Project", back_populates="tasks")
    sprint = relationship("Sprint", back_populates="tasks")
    # backlog = relationship("ProductBacklog")
    assigned_user = relationship("User", back_populates="assigned_tasks", foreign_keys=[assigned_to])
    creator = relationship("User", back_populates="created_tasks", foreign_keys=[created_by])
    subtasks = relationship("SubTask", back_populates="parent_task", cascade="all, delete-orphan")
    activity_logs = relationship("ActivityLog", cascade="all, delete-orphan")
    comments = relationship(
        "TaskComment", back_populates="task", cascade="all, delete-orphan", passive_deletes=True
    )
    notifications = relationship("Notification", back_populates="task", cascade="all, delete-orphan")


class Comment(Base):
    __tablename__ = "comments"

    id = Column(Integer, primary_key=True, index=True)
    key = Column(String(30), nullable=True, index=True)
    labels = Column(JSON, default=list, nullable=False, server_default="[]")
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    # 🆕 link to sprint
    sprint_id = Column(Integer, ForeignKey("sprints.id"), nullable=True)  # ✅ new

    bug_title = Column(String(255), nullable=True)
    steps_to_reproduce = Column(Text, nullable=True)
    actual_result = Column(Text, nullable=True)
    expected_result = Column(Text, nullable=True)
    severity = Column(String(50), default="medium")
    priority = Column(String(50), default="medium")
    module_name = Column(String(255), nullable=False)
    status = Column(String(50), default="open")

    reported_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    resolved_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    in_progress_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    started_at = Column(DateTime, nullable=True)

    attachment_url = Column(String(500), nullable=True)
    attachment_name = Column(String(255), nullable=True)
    bug_reported_date = Column(DateTime, default=datetime.utcnow)
    bug_closed_date = Column(DateTime, nullable=True)
    dev_comments = Column(Text, nullable=True)
    dev_status = Column(String(50), nullable=True)
    estimated_fix_date = Column(DateTime, nullable=True)
    deployment_date = Column(DateTime, nullable=True)
    retest_date = Column(DateTime, nullable=True)
    retest_result = Column(String(50), nullable=True)
    board_status = Column(String(50), default="todo", nullable=True)
    due_date = Column(Date)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    project = relationship("Project")
    user = relationship("User", foreign_keys=[user_id])
    reporter = relationship("User", foreign_keys=[reported_by])
    resolver = relationship("User", foreign_keys=[resolved_by])
    notifications = relationship("Notification", back_populates="comments", cascade="all, delete-orphan")

    # 🆕 relationship with Sprint
    sprint = relationship("Sprint", back_populates="bugs")

class TaskComment(Base):
    """A message in a task's discussion. (The older Comment model stores bugs.)"""
    __tablename__ = "task_comments"

    id = Column(Integer, primary_key=True, index=True)
    task_id = Column(Integer, ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    task = relationship("Task", back_populates="comments")
    user = relationship("User")


# SubTask Model
class ChatChannel(Base):
    """A team chat room: a named channel, or a direct conversation between two people."""
    __tablename__ = "chat_channels"
    __table_args__ = (UniqueConstraint("tenant_id", "dm_key", name="uq_chat_direct"),)

    id = Column(Integer, primary_key=True)
    tenant_id = Column(Integer, ForeignKey("tenants.id", ondelete="CASCADE"), nullable=True, index=True)
    name = Column(String(80), nullable=True)          # empty for direct messages
    kind = Column(String(10), nullable=False, default="channel")  # channel | direct
    private = Column(Boolean, nullable=False, default=False)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=True)
    dm_key = Column(String(40), nullable=True)        # "smaller_id-larger_id"
    created_at = Column(DateTime, default=datetime.utcnow)


class ChatMember(Base):
    """Who belongs to a private or direct chat, and how far everyone has read."""
    __tablename__ = "chat_members"

    channel_id = Column(Integer, ForeignKey("chat_channels.id", ondelete="CASCADE"), primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    last_read_id = Column(Integer, nullable=False, default=0)


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True)
    channel_id = Column(Integer, ForeignKey("chat_channels.id", ondelete="CASCADE"), nullable=False, index=True)
    parent_id = Column(Integer, ForeignKey("chat_messages.id", ondelete="CASCADE"), nullable=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class ChatReaction(Base):
    __tablename__ = "chat_reactions"

    message_id = Column(Integer, ForeignKey("chat_messages.id", ondelete="CASCADE"), primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    emoji = Column(String(8), primary_key=True)


class ChatPresence(Base):
    """When each person last had the chat open."""
    __tablename__ = "chat_presence"

    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    seen_at = Column(DateTime, nullable=False)


class TicketLink(Base):
    """A relation between two tickets. A ticket is a task or a bug."""
    __tablename__ = "ticket_links"
    __table_args__ = (
        UniqueConstraint("source_type", "source_id", "target_type", "target_id", "link_type",
                         name="uq_ticket_links"),
    )

    id = Column(Integer, primary_key=True, index=True)
    source_type = Column(String(10), nullable=False)
    source_id = Column(Integer, nullable=False, index=True)
    target_type = Column(String(10), nullable=False)
    target_id = Column(Integer, nullable=False, index=True)
    link_type = Column(String(20), nullable=False)
    created_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class AppSetting(Base):
    """Platform-wide settings an administrator can change while the app runs."""
    __tablename__ = "app_settings"

    key = Column(String(50), primary_key=True)
    value = Column(JSON, nullable=False)


class TicketTriage(Base):
    """The triage agent's suggestions for one ticket, waiting to be accepted or dismissed."""
    __tablename__ = "ticket_triage"
    __table_args__ = (UniqueConstraint("ticket_type", "ticket_id", name="uq_ticket_triage"),)

    id = Column(Integer, primary_key=True)
    ticket_type = Column(String(10), nullable=False)
    ticket_id = Column(Integer, nullable=False)
    status = Column(String(20), nullable=False)  # running, ready, none, accepted, dismissed, failed
    labels = Column(JSON, default=list, nullable=False)
    links = Column(JSON, default=list, nullable=False)
    error = Column(String(300), nullable=True)
    updated_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class ProjectRepository(Base):
    """The GitHub repository the coding agent works on for a project."""
    __tablename__ = "project_repositories"

    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), primary_key=True)
    repo = Column(String(200), nullable=False)  # owner/name
    token = Column(Text, nullable=False)  # encrypted
    base_branch = Column(String(200), nullable=True)
    auto_start = Column(Boolean, default=False, nullable=False)


class AgentRun(Base):
    """One attempt by the coding agent on a ticket."""
    __tablename__ = "agent_runs"

    id = Column(Integer, primary_key=True)
    ticket_type = Column(String(10), nullable=False)
    ticket_id = Column(Integer, nullable=False, index=True)
    status = Column(String(20), nullable=False, default="queued")  # queued, working, finished, failed, stopped
    step = Column(String(200))
    pr_url = Column(String(300))
    repo = Column(String(200))
    branch = Column(String(200))  # a later run adds to the same pull request while it is open
    tests = Column(String(20))  # running, passed, failed, none, unknown
    report = Column(JSON)
    feedback = Column(Text)
    summary = Column(Text)
    error = Column(String(300))
    started_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"))
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class TicketAssignment(Base):
    """History of who a ticket was given to."""
    __tablename__ = "ticket_assignments"

    id = Column(Integer, primary_key=True)
    ticket_type = Column(String(10), nullable=False)
    ticket_id = Column(Integer, nullable=False, index=True)
    from_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"))
    to_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"))
    changed_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"))
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class SubTask(Base):
    __tablename__ = "subtasks"
    
    id = Column(Integer, primary_key=True, index=True)
    parent_task_id = Column(Integer, ForeignKey("tasks.id"), nullable=False)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    estimated_hours = Column(Numeric(5, 2), default=0)
    assigned_to = Column(Integer, ForeignKey("users.id"), nullable=True)
    completed = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    parent_task = relationship("Task", back_populates="subtasks")
    assigned_user = relationship("User")

# ActivityLog Model
class ActivityLog(Base):
    __tablename__ = "activity_log"
    
    id = Column(Integer, primary_key=True, index=True)
    task_id = Column(Integer, ForeignKey("tasks.id"), nullable=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    action = Column(String(100), nullable=False)
    description = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Relationships
    task = relationship("Task", back_populates="activity_logs")
    user = relationship("User")

class Epic(Base):
    __tablename__ = "epics"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    description = Column(Text)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False, index=True)
    project = relationship("Project", back_populates="epics")
    user_stories = relationship("UserStory", back_populates="epic", cascade="all, delete-orphan")


class UserStory(Base):
    __tablename__ = "user_stories"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    epic_id = Column(Integer, ForeignKey("epics.id"), nullable=True)
    feature_id = Column(Integer, ForeignKey("features.id"), nullable=True)

    title = Column(String(200), nullable=False)
    description = Column(Text)
    acceptance_criteria = Column(Text)
    story_points = Column(Integer)
    priority = Column(String(20), default="medium")

    approval_status = Column(SQLEnum(BacklogStatus), default=BacklogStatus.PENDING, nullable=False)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    approved_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    approval_date = Column(DateTime, nullable=True)
    rejection_reason = Column(Text, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    project = relationship("Project", back_populates="user_stories")
    epic = relationship("Epic", back_populates="user_stories")
    feature = relationship("Feature", back_populates="user_stories")
    notifications = relationship("Notification", back_populates="user_story", cascade="all, delete-orphan")

    creator = relationship("User", foreign_keys=[created_by])
    approver = relationship("User", foreign_keys=[approved_by])

    sprint_backlog_items = relationship(
        "SprintBacklog",
        back_populates="user_story",
        cascade="all, delete-orphan"
    )

    tasks = relationship(
        "Task",
        back_populates="user_story",
        cascade="all, delete-orphan"
    )


class Feature(Base):
    __tablename__ = "features"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    
    project_id = Column(Integer, ForeignKey("projects.id"))
    epic_id = Column(Integer, nullable=True)
    
    created_by = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime, default=datetime.utcnow)

    # relationships
    project = relationship("Project", back_populates="features")
    user_stories = relationship("UserStory", back_populates="feature")

class Feedback(Base):
    __tablename__ = "feedbacks"

    id = Column(Integer, primary_key=True, index=True)
    client_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"))
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=True)
    sprint_id = Column(Integer, ForeignKey("sprints.id", ondelete="CASCADE"), nullable=True)
    rating = Column(Integer, nullable=False)  # 1–5 stars
    message = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    client = relationship("User", back_populates="feedbacks")
    project = relationship("Project", back_populates="feedbacks")
    sprint = relationship("Sprint", back_populates="feedbacks")


# # ---------------- Notification Model ---------------- #
class Notification(Base):
    __tablename__ = "notifications"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    type = Column(SQLEnum(NotificationType), nullable=False)
    title = Column(String(255), nullable=False)
    message = Column(Text, nullable=False)
    
    # Optional links to related entities
    task_id = Column(Integer, ForeignKey("tasks.id"), nullable=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=True)
    sprint_id = Column(Integer, ForeignKey("sprints.id"), nullable=True)
    bug_id = Column(Integer, ForeignKey("comments.id"), nullable=True)
    user_story_id = Column(Integer, ForeignKey("user_stories.id"), nullable=True)
    
    # Notification metadata
    read = Column(Boolean, default=False, index=True)
    read_at = Column(DateTime, nullable=True)
    
    # Timestamps
    created_at = Column(DateTime, default=datetime.utcnow, index=True)
    
    # Relationships
    user = relationship("User", back_populates="notifications")
    task = relationship("Task", back_populates="notifications", uselist=False)
    project = relationship("Project", back_populates="notifications", uselist=False)
    sprint = relationship("Sprint", back_populates="notifications", uselist=False)
    comments = relationship("Comment", back_populates="notifications", uselist=False)
    user_story = relationship("UserStory", back_populates="notifications", uselist=False)


# models/models.py

class BlockedEmail(Base):
    """
    Track and block failed login attempts for non-existent emails
    Prevents account enumeration attacks
    """
    __tablename__ = "blocked_emails"
    
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(100), index=True, nullable=False)
    ip_address = Column(String(45), nullable=False)  # Track which IP attempted
    created_at = Column(DateTime, default=datetime.utcnow, index=True)
    blocked_until = Column(DateTime, nullable=True, index=True)
    is_blocked = Column(Boolean, default=False, index=True)
    
    # For debugging/auditing
    def __repr__(self):
        return f"<BlockedEmail {self.email} blocked={self.is_blocked}>"



class SprintTaskTester(Base):
    __tablename__ = "sprint_task_testers"
    
    id = Column(Integer, primary_key=True)
    sprint_id = Column(Integer, ForeignKey("sprints.id", ondelete="CASCADE"))
    task_id = Column(Integer, ForeignKey("tasks.id", ondelete="CASCADE"))
    tester_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"))
    assigned_at = Column(DateTime, default=datetime.utcnow)
    
    sprint = relationship("Sprint")
    task = relationship("Task")
    tester = relationship("User", foreign_keys=[tester_id])
    
    __table_args__ = (
        UniqueConstraint('sprint_id', 'task_id', 'tester_id'),
    )
# ════════════════════════════════════════════════════════════════════
# 💬 COMMENTED OUT: IP-based blocking table
# ════════════════════════════════════════════════════════════════════
"""
class IPAttackLog(Base):
    '''
    Track failed login attempts by IP address
    ⚠️ Use with caution in enterprise environments
    '''
    __tablename__ = "ip_attack_logs"
    
    id = Column(Integer, primary_key=True, index=True)
    ip_address = Column(String(45), index=True, nullable=False)
    attempted_email = Column(String(100))
    created_at = Column(DateTime, default=datetime.utcnow, index=True)
    banned_until = Column(DateTime, nullable=True)
    is_banned = Column(Boolean, default=False, index=True)
"""