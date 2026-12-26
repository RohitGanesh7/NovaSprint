# Avarta — User Manual

**Version:** 1.0  
**Last updated:** July 2026  
**Application:** Avarta Agile Hub

---

## Table of Contents

1. [Welcome](#1-welcome)
2. [Signing In & Your Account](#2-signing-in--your-account)
3. [Understanding the Interface](#3-understanding-the-interface)
4. [Your Role at a Glance](#4-your-role-at-a-glance)
5. [Working with Projects](#5-working-with-projects)
6. [Building the Backlog](#6-building-the-backlog)
7. [Planning & Running Sprints](#7-planning--running-sprints)
8. [Managing Tasks](#8-managing-tasks)
9. [Reporting & Fixing Bugs](#9-reporting--fixing-bugs)
10. [Using AI Analysis](#10-using-ai-analysis)
11. [Viewing Reports](#11-viewing-reports)
12. [Notifications](#12-notifications)
13. [Client Users](#13-client-users)
14. [Company Admin Tasks](#14-company-admin-tasks)
15. [Tips & Frequently Asked Questions](#15-tips--frequently-asked-questions)

---

## 1. Welcome

### What is Avarta?

Avarta is your team's Agile workspace. Use it to plan software projects, organize work into sprints, assign tasks, track progress, and manage quality through bug reporting and verification — all in one place.

### How work flows through Avarta

Every piece of work follows this path:

```
Project  →  Epic  →  Feature  →  User Story  →  Sprint  →  Task  →  Testing  →  Done
```

| Term | What it means |
|------|---------------|
| **Project** | The main container for all work (e.g., "Mobile Banking App") |
| **Epic** | A large initiative within a project (e.g., "User Authentication") |
| **Feature** | A specific capability within an epic (e.g., "Social Login") |
| **User Story** | A requirement written from the user's perspective |
| **Sprint** | A time-boxed period (usually 1–2 weeks) of committed work |
| **Task** | A concrete piece of work assigned to a team member |
| **Bug** | A defect found during testing |

---

## 2. Signing In & Your Account

### Logging in

1. Open Avarta in your browser.
2. Enter your **email** and **password**.
3. Click **Sign In**.

You will be taken to your **Dashboard** (or **Client Dashboard** if you are a client user).

### First-time login

If your account was created by an administrator, you may receive a temporary password by email. On first login:

1. Sign in with the credentials you received.
2. A **Set New Password** dialog will appear.
3. Enter and confirm your new password.
4. Click **Save** — you will then enter the application.

### Forgot your password?

1. On the login page, click **Forgot Password?**
2. Enter your registered email address.
3. Click **Send reset link**.
4. Open the link in the email and choose a new password. The link works once and expires after 30 minutes.

### Getting an account

You cannot sign yourself up. Ask your company administrator or Scrum Master to add you. You will receive a temporary password by email. If the email cannot be sent, the person who added you sees the password once and passes it on to you.

### Your profile

1. Click your **name or avatar** at the bottom of the left sidebar.
2. On the Profile page you can view and update your personal details.

### Signing out

Click the **Logout** button at the bottom of the left sidebar.

### Session notice

Avarta allows only **one active session** per account. If you sign in on another device or browser, your previous session will end and you will see a **Session Ended** message. Sign in again to continue.

---

## 3. Understanding the Interface

### Layout

Avarta has three main areas:

| Area | Location | Purpose |
|------|----------|---------|
| **Sidebar** | Left side | Navigate between modules |
| **Header** | Top | Notifications and quick actions |
| **Main content** | Center | The page you are viewing |

### Collapsing the sidebar

Click the **menu icon** (☰) at the top of the sidebar to collapse or expand it.

### Sidebar menu items

Depending on your role, you may see some or all of these:

| Menu | What you do here |
|------|------------------|
| **Dashboard** | Overview of projects, tasks, and bugs |
| **Projects** | Create and manage projects |
| **Epics** | Define large work initiatives |
| **Features** | Break epics into features |
| **User Stories** | Write and manage backlog items |
| **Tasks** | View and work on assigned tasks |
| **Sprints** | Create and track sprints |
| **Sprint Backlog** | Add items to upcoming sprints |
| **Bugs** | View and manage defects |
| **Reports** | Bug summaries and exports |
| **Users** | View team members |
| **Admin Guide** | In-app workflow guide (Company Admin only) |
| **Client Dashboard** | Read-only project view (Client only) |

---

## 4. Your Role at a Glance

Your role determines what you can see and do. Here is a quick guide for each role.

### Company Admin

You manage the organization. You can create projects, manage users, approve stories, run AI analysis, and access the Admin Guide.

**Your typical day:** Set up projects → assign teams → review reports → manage users.

---

### Project Manager / Product Owner

You define what gets built and track delivery. You can create and edit projects, write stories, approve backlog items, and use AI analysis.

**Your typical day:** Review backlog → approve stories → check sprint progress → review reports.

---

### Scrum Master

You keep the team moving. You plan sprints, manage the sprint backlog, and coordinate work across the team.

**Your typical day:** Plan sprints → move stories into sprints → monitor the sprint board → unblock the team.

---

### Developer

You build the product. You work on assigned tasks, update statuses, add subtasks, and fix bugs reported by testers.

**Your typical day:** Check assigned tasks → update progress → move tasks to "Ready for Testing" → fix reported bugs.

---

### Tester (QA)

You ensure quality. You report bugs, verify fixes, and manage the bug lifecycle.

**Your typical day:** Test completed tasks → report bugs → verify developer fixes → reopen if needed.

---

### Client

You monitor progress on your projects. You have read-only access to the Client Dashboard.

**Your typical day:** Open Client Dashboard → review sprint and task progress.

---

## 5. Working with Projects

> **Who can do this:** Company Admin, Project Manager, Product Owner, Scrum Master

### Creating a project

1. Go to **Projects** in the sidebar.
2. Click **Create Project** (or **+ New Project**).
3. Fill in the details:
   - **Title** — project name
   - **Description** — brief overview
   - **Start date** and **End date**
   - **Client** — select a client user (optional)
4. Click **Save**.

### Adding team members

1. Open the project you want to edit.
2. Go to the **Team / Members** section.
3. Add individual users or assign an entire **Team**.
4. Save your changes.

> When you assign a Team, all members of that team are automatically added to the project.

### Uploading project documents

1. Open the project.
2. Click **Documents** or the document upload area.
3. Upload files such as:
   - Requirements document
   - Analysis output
   - Design documents (SAD, ERD, etc.)
4. Files are stored with the project for reference.

### Setting environment links

When editing a project, you can add:

- **Dev URL** — development environment link
- **UAT URL** — user acceptance testing link
- **Git repository links** — frontend, middle tier, and database repos

These help the team quickly access environments and code during development.

### Viewing project overview

Click a project card or the **Overview** action to see:

- Project status and dates
- Team members
- Summary statistics
- Linked documents

---

## 6. Building the Backlog

The backlog is where you define *what* needs to be built before it goes into a sprint.

### Step 1: Create an Epic

1. Go to **Epics**.
2. Click **Create Epic**.
3. Enter a **title** and **description**.
4. Select the **project** it belongs to.
5. Save.

**Example:** Epic = "Payment Processing"

### Step 2: Create a Feature

1. Go to **Features**.
2. Click **Create Feature**.
3. Enter a **title** and **description**.
4. Link it to the parent **Epic** and **Project**.
5. Save.

**Example:** Feature = "Credit Card Payments" (under Payment Processing epic)

### Step 3: Create a User Story

1. Go to **User Stories**.
2. Click **Create User Story**.
3. Fill in:
   - **Title** — short summary (e.g., "User can pay with Visa/Mastercard")
   - **Description** — what the user needs and why
   - **Acceptance criteria** — conditions that must be met
   - **Story points** — effort estimate (optional)
   - **Epic / Feature** — link to parent items
4. Save. The story starts with status **Pending**.

### Step 4: Approve the story

> **Who can approve:** Product Owner, Company Admin, Scrum Master, Project Manager

1. Open the user story.
2. Review the description and acceptance criteria.
3. Click **Approve** or **Reject**.
   - **Approved** — ready to be added to a sprint
   - **Rejected** — sent back for revision
   - **Pending** — awaiting review

> **Important:** Only **Approved** stories can be added to a sprint. This keeps unreviewed work out of active sprints.

---

## 7. Planning & Running Sprints

### Creating a sprint

1. Go to **Sprints**.
2. Click **Create Sprint**.
3. Enter:
   - **Sprint name** (e.g., "Sprint 3 — Payment Module")
   - **Start date** and **End date**
   - **Goal** — what the team commits to deliver
   - **Project**
4. Save. The sprint starts in **Planning** status.

### Adding items to the sprint backlog

1. Go to **Sprint Backlog** (or open the sprint and go to its backlog tab).
2. Select the sprint you are planning.
3. From the **Available Stories** list, add approved user stories.
4. You can also add existing tasks and bug-fix items.
5. Save.

### Starting a sprint

1. Open the sprint detail page.
2. Click **Start Sprint**.
3. Status changes from **Planning** to **Active**.

### Using the Sprint Board

1. Open a sprint.
2. Click **Board** (or go to `/sprints/:id/board`).
3. Tasks appear as cards in columns matching their status.
4. Drag cards between columns to update status (if your role allows).

**Board columns typically reflect:**

| Column | Meaning |
|--------|---------|
| To Do | Not started |
| In Progress | Being worked on |
| Ready for Testing | Handed to QA |
| Testing | Under QA review |
| Done | Completed |

### Sprint Burndown

1. Open an active sprint.
2. Click **Burndown**.
3. View a chart showing remaining work over time — useful for daily standups.

### Completing a sprint

1. Open the sprint.
2. Click **Complete Sprint**.
3. Status changes to **Completed**.
4. Review any incomplete items and move them to the next sprint if needed.

---

## 8. Managing Tasks

### Creating a task

1. Go to **Tasks**.
2. Click **Create Task** (or **+ New Task**).
3. Fill in:
   - **Title** and **Description**
   - **Project** and linked **User Story**
   - **Sprint** (optional — can assign later)
   - **Assignee** — team member responsible
   - **Type** — Development, Testing, or Bug Fix
   - **Priority**
4. Save.

### Viewing your tasks

- Go to **Tasks** to see all tasks (managers see all; developers typically see their own).
- Go to **Dashboard** for a quick view of recent and pending tasks.

### Updating task status

Open a task and change its status as you progress:

| Status | When to use it |
|--------|----------------|
| **To Do** | Task is created but not started |
| **In Progress** | You are actively working on it |
| **Deployment** | Code is deployed to a test environment |
| **Ready for Testing** | Hand off to QA — tester gets notified |
| **Testing** | QA is reviewing the work |
| **Testing Failed** | QA found issues — back to development |
| **Production** | Deployed to production environment |
| **Bug Reported** | A defect was found during testing |
| **Completed** | Work is fully done |

**Typical developer flow:**

```
To Do → In Progress → Deployment → Ready for Testing
```

**Typical tester flow after receiving a task:**

```
Ready for Testing → Testing → Completed (or Testing Failed)
```

### Adding comments

1. Open a task.
2. Scroll to the **Comments** section.
3. Type your message and submit.
4. Team members receive notifications for new comments.

### Using subtasks

For complex tasks, break work into smaller pieces:

1. Open the parent task.
2. Go to the **Subtasks** section.
3. Click **Add Subtask**.
4. Enter title, assignee, and status.
5. Track each subtask independently.

> Subtasks help you show granular progress without creating separate top-level tasks.

### Task details page

The task detail page shows:

- Status and assignee
- Linked user story and sprint
- Comments and activity history
- Subtasks
- Related bugs

---

## 9. Reporting & Fixing Bugs

### For Testers: Reporting a bug

1. Go to **Bugs** in the sidebar (or **Tester Bugs** for the dedicated QA view).
2. Click **Report Bug** or **Create Bug**.
3. Fill in:
   - **Title** — short description of the issue
   - **Description** — what went wrong
   - **Steps to reproduce** — numbered steps so a developer can recreate it
   - **Severity** — how critical the bug is
   - **Priority** — how urgently it should be fixed
   - **Project** and linked **Task** (if applicable)
   - **Attachments** — screenshots, logs, or videos
4. Submit the bug.

### Bulk bug upload

Testers can upload multiple bugs at once using an Excel sheet:

1. Go to the Bugs page.
2. Click **Upload Sheet** (or similar upload action).
3. Select your prepared Excel file.
4. Review imported bugs and confirm.

### For Developers: Fixing a bug

1. Go to **Bugs** → **Dev Bugs** (or the developer bug view).
2. Find bugs assigned to you or your project.
3. Click **Start Work** to indicate you are working on it.
4. Fix the issue in code and deploy.
5. Add a **Dev Comment** explaining what you changed.
6. Mark the bug as **Fixed**.

### For Testers: Verifying a fix

1. Go to **Tester Bugs**.
2. Find bugs marked as **Fixed**.
3. Re-test using the original steps to reproduce.
4. Choose one:
   - **Verify / Close** — bug is resolved
   - **Reopen** — issue still exists; add notes on what failed

### Bug status flow

```
Reported  →  In Progress (Dev)  →  Fixed  →  Verified (Closed)
                                         ↘  Reopened  ↗
```

### Who can do what with bugs

| Role | Can do |
|------|--------|
| Tester | Create, edit, delete, upload, verify bugs |
| Developer | View bugs, start work, add dev comments, mark fixed |
| All other roles | View bugs only |

---

## 10. Using AI Analysis

> **Who can use this:** Company Admin, Project Manager, Scrum Master, Product Owner

AI Analysis reads a PDF requirements document and automatically generates epics, features, user stories, a sprint plan, test cases, and a test strategy.

### Running AI Analysis

1. Go to **Projects**.
2. Find your project and click **AI Analysis**.
3. In the modal, **upload a PDF** file (drag-and-drop or click to browse).
4. Click **Analyze**.
5. Wait while the system processes the document. You will see progress steps:
   - Parsing PDF
   - Chunking text
   - Extracting requirements
   - Generating sprint plan
   - Creating test cases
   - Building test strategy

### Reviewing results

When analysis completes, review the results in tabs:

| Tab | Contents |
|-----|----------|
| **Backlog** | Generated epics, features, and user stories |
| **Sprint Plan** | Suggested sprint assignments |
| **Test Cases** | Test cases per user story |
| **Test Strategy** | Overall testing approach |

Click epic and feature rows to expand and review the hierarchy.

### Saving to your project

1. After reviewing, click **Create** (or **Save to Project**).
2. Epics, features, and user stories are created in your project.
3. Stories are automatically **approved** and ready for sprint planning.

> **Tip:** Always review AI-generated content before saving. Edit or remove items that don't match your requirements.

---

## 11. Viewing Reports

1. Go to **Reports** in the sidebar.
2. Select filters:
   - **Project**
   - **Bug status**
   - **Severity**
   - **Priority**
3. View the summary table and charts.
4. Click **Export to Excel** to download a spreadsheet for meetings or stakeholders.

### Dashboard statistics

The **Dashboard** also shows at-a-glance numbers:

- Total projects
- Task counts (completed, pending, in testing)
- Bug statistics
- Recent task activity

---

## 12. Notifications

### Notification bell

Click the **bell icon** in the header to open your notification panel.

### What triggers notifications

| Event | Who gets notified |
|-------|-------------------|
| Task assigned to you | Assignee |
| Task status changed | Assignee, creator, team |
| Task ready for testing | Assigned tester |
| Bug reported | Developer, project team |
| Bug fixed | Reporter (tester) |
| Sprint started or ending | Sprint team |
| Story approved or rejected | Story creator |
| Comment added | Task participants |
| Mentioned in a comment | Mentioned user |

### Managing notifications

- Click a notification to go to the related item.
- Mark individual notifications as **Read**.
- Use **Clear All** to dismiss all notifications.

Notifications update in **real time** — you do not need to refresh the page.

---

## 13. Client Users

If you have the **Client** role, your experience is simplified:

### Client Dashboard

1. Sign in — you are taken directly to the **Client Dashboard**.
2. View your assigned projects.
3. See sprint progress and task status.
4. Monitor delivery without access to internal team tools.

### What clients cannot do

- Create or edit projects, stories, tasks, or sprints
- Report or manage bugs
- Access the team Dashboard, Backlog, or Users pages
- Run AI Analysis

---

## 14. Company Admin Tasks

> **Who can do this:** Company Admin only

### Managing users

1. Go to **Users**.
2. To **add a user:** Click Create User, enter name, email, and role, then save. A password is emailed to them.
3. To **edit a user:** Click the user, update details or role, save.
4. To **delete a user:** Click Delete (use with caution).
5. To **unlock a locked account:** Select the user and click Unlock Account.

### Admin Guide

Avarta includes a built-in workflow guide:

1. Go to **Admin Guide** in the sidebar.
2. Follow the 8-step overview from project setup through reporting.
3. Use it to onboard new team members.

### Creating teams

Teams are groups of users that can be assigned to projects at once. Manage teams when creating or editing projects via the team picker.

---

## 15. Tips & Frequently Asked Questions

### Tips for a smooth workflow

1. **Always approve stories before sprint planning.** Unapproved stories cannot enter sprints.
2. **Link tasks to user stories.** This keeps traceability from requirements to code.
3. **Update task status promptly.** Your team and notifications depend on accurate status.
4. **Use subtasks for large work items.** They make progress visible without cluttering the task list.
5. **Add clear steps to reproduce in bugs.** Developers fix bugs faster with good reproduction steps.
6. **Review AI output before saving.** Generated content is a starting point, not a final backlog.

### Frequently asked questions

**Q: I can't see a project my colleague is working on.**  
A: You may not be assigned as a project member. Ask your Company Admin or Project Manager to add you.

**Q: I can't add a story to a sprint.**  
A: The story must have **Approved** status. Ask a Product Owner or Admin to approve it first.

**Q: I was signed out unexpectedly.**  
A: Avarta allows one session at a time. If you signed in elsewhere, your previous session ended. Sign in again.

**Q: I forgot my password.**  
A: Use **Forgot Password** on the login page. A reset link will be sent to your email.

**Q: My account is locked.**  
A: Too many failed login attempts lock your account. Contact your Company Admin to unlock it.

**Q: I can't delete a bug.**  
A: Only **Testers** can delete bug records. Other roles can view bugs but not delete them.

**Q: Where do I upload requirements for AI Analysis?**  
A: Go to **Projects**, open your project, and click **AI Analysis**. Upload a PDF — not a Word or Excel file.

**Q: Can I work on multiple sprints at once?**  
A: Yes. A project can have multiple sprints, but typically only one is **Active** at a time.

**Q: What's the difference between Sprint Backlog and User Stories?**  
A: **User Stories** is the full product backlog. **Sprint Backlog** is the subset of approved items committed to a specific sprint.

**Q: How do I export data for a meeting?**  
A: Go to **Reports** and click **Export to Excel**.

---

## Quick Reference Card

### Task status order (developer)

```
To Do → In Progress → Deployment → Ready for Testing
```

### Bug lifecycle

```
Reported → Fixed → Verified (or Reopened)
```

### Story approval before sprint

```
Create Story → Pending → Approved → Add to Sprint
```

### Who approves stories?

Product Owner · Company Admin · Scrum Master · Project Manager

### Who reports bugs?

Testers only

### Who fixes bugs?

Developers

---

## Related Documentation

| Document | Description |
|----------|-------------|
| [Product Manual](PRODUCT_MANUAL.md) | Full product reference including technical details |
| [Admin Guide](/admin-guide) | In-app workflow guide (Company Admin) |

---

*For technical setup and API details, see the [Product Manual](PRODUCT_MANUAL.md).*

*© 2026 Avarta. All rights reserved.*
