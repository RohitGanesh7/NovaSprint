# Step 2: ticket keys, labels, links and a live board

This folder is step 1 plus step 2. Your original `OptimaZira` folder was not modified.

## New

- **Ticket keys** like `SHOP-27` on tasks and bugs. The prefix comes from the project name, and tasks and bugs share one number sequence. Existing tickets are numbered automatically, oldest first, when the server first starts.
- **Labels** on tasks and bugs, shown on the board and the task list, with a label filter on the board.
- **Links** between tickets: relates to, blocks, is blocked by, duplicates, is duplicated by. `/tickets/SHOP-27` opens a ticket.
- **Live board**: an open sprint board picks up other people's changes within about 5 seconds.

## Before you use it

Read the steps in `STEP1_CHANGES.md` first. Back up the database before the first start: new columns and one new table (`ticket_links`) are added automatically.

## Not included

- Project prefixes cannot be edited yet.
- Labels and links are added after a ticket is created, not on the create form.
- The live update covers the sprint board only.
