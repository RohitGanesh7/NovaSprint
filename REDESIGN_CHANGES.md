# Redesign: all screens

The look is now a plain, Jira-style work tool. The backend is unchanged.

- White top bar with ticket search, notifications and an account menu (Profile, Log out).
- Light sidebar grouped into Planning, Delivery and Administration.
- Sprint board: grey columns, white cards with key, priority, points and initials.
- Task and bug pages: description and comments on the left, assignee, labels and details on the right.
- Simple centred sign-in card. Flat page headers, tables and forms everywhere.
- Task list now has Priority and Assignee columns.
- Removed the welcome pop-up, gradients, blur effects and the marketing panel on sign-in.
- The sprint summary boxes above the board are now one line of totals; each column shows its own count and points.

The accent colour is blue. To go back to orange, edit `brand` at the top of `frontend/tailwind.config.js`.

Setup is the same as before.
