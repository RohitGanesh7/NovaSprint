# Step 4: coding agent on the card

This folder is the complete latest code: steps 1 to 4. Your original `OptimaZira` folder was not modified.

## New

- **Repositories** page for the Company Admin: connect each project to a GitHub repository.
- **Coding agent.** "Start coding agent" on a task or bug reads the repository, edits files and opens a draft pull request. The card shows Waiting, Working, Failed or "Review pull request". A project can also start it when a card first moves to In Progress (off by default).
- A person reviews and merges on GitHub. The agent cannot merge and does not move the card.

## To turn it on

1. Put your code in a GitHub repository.
2. In GitHub, make a fine-grained token for that one repository with read and write access to **Contents** and **Pull requests** only. Do not give it Workflows.
3. Sign in as Super Admin and set up **AI settings**.
4. Sign in as Company Admin, open **Repositories**, enter `owner/repository` and the token, and press Save.

## Know before using it

- The agent **does not run or test code**. Read every change.
- It uses the model in AI settings. A small local model such as `qwen3:8b` is likely to manage only very small changes; Claude should do much better. Neither was tried.
- With Claude or an outside server, your source code is sent to that service.
- If the repository has automated checks that run on pull requests with secrets, a change from the agent runs in them before you review it. Keep secrets out of pull request checks.
- The agent cannot edit `.github` files, `.env` files or key files.
- A later version could give the agent a sandbox where it runs your tests (for example Claude Managed Agents).

## How to run the app

    cd backend
    pip install -r requirements.txt
    cp .env.example .env      # then fill it in
    uvicorn main:app --port 8000

    cd frontend
    npm ci --legacy-peer-deps
    npm start

Back up your database before the first start. New columns and tables are added automatically. Read `STEP1_CHANGES.md` for the password changes to make first.
