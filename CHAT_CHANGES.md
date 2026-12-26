# Team chat

A new "Chat" page in the menu.

- Channels (public, private, or limited to one project's team) and direct messages.
- Reply threads, emoji reactions, @mentions, unread counts and online dots.
- Ticket keys such as OS-2 show as a card with status and assignee.
- "Create ticket" on any message makes a task and posts its key back in the thread.
  If AI is set up, the triage agent then suggests labels and links on the ticket.
- A mention, or a direct message while you are away, appears under the bell.

Who can see what: clients and the Super Admin have no chat. Private channels and
direct messages are visible to their members only, including from company admins.

Not included yet: file attachments, editing a message, adding people to a private
channel after it is created, and automatic "ticket moved" posts.

Messages refresh every few seconds. The new database tables are created
automatically when the backend starts.
