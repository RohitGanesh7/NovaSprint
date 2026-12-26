# Step 1: security and broken basics

This folder is a changed copy. Your original `OptimaZira` folder was not modified.

## Fixed

**Accounts**
- Anyone could sign up as a company admin. Sign-up is now invite only.
- New users got guessable passwords (`firstname@123`). They now get random ones.
- Anyone could reset another person's password to a guessable one. "Forgot password" now emails a one-time link.
- People could raise their own role.
- Welcome emails were never sent.

**Privacy**
- One company could read, edit and delete another company's work.
- Uploaded files were open to anyone. They now need a signed link that expires after 12 hours.
- Notifications could reach people in other companies.

**Broken features**
- Task comments, the sub-task list, "clear all notifications" and the user-story endpoints returned errors.
- "Production" tasks counted as unfinished and were dropped from their sprint when it was completed.
- Board rules (who can move what) were checked only in the browser.

## Before you use it

1. Change the email account password that was written in `backend/test.py`, and the database password that was in a comment in `backend/core/config.py`. Removing them from the code does not make them safe again.
2. Set `APP_URL` in `backend/.env` (see `backend/.env.example`) and check the email settings.
3. Existing accounts keep their old passwords. Reset any that still use `firstname@123`, and delete or change the demo accounts.
4. Install the updated `backend/requirements.txt` (versions are now fixed).
5. Back up the database before the first start. One new table, `task_comments`, is added automatically.

## Checked

- 41 backend tests pass (`backend/tests`), one small frontend test passes, and the app builds.
- Clicked through in a browser: creating a company, adding a user, password reset and task comments.
- Not checked: real email delivery, Docker, and your real data.

## Noticed but not changed

- Deleting an organization, or a user who created work, is likely to fail because of linked records.
- The production Dockerfile runs with `--reload`, and uploads are not stored on a Docker volume, so they can be lost on redeploy.
- The sign-in response reveals whether an email address is registered.
