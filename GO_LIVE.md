# Putting Novasprint online

## What you need
- A Linux server with Docker and Docker Compose. Start with 2 CPUs, 4 GB RAM and 40 GB disk.
- A domain name whose DNS "A" record points to the server.
- Ports 80 and 443 open. Nothing else needs to be open apart from your own SSH.
- An email account that can send by SMTP, for invitations and password resets.

## Start it
1. Copy this folder to the server and go into it.
2. `cp .env.production.example .env`, then fill in every line. Make secrets with `openssl rand -hex 32`.
3. `chmod 600 .env`
4. `docker compose -f docker-compose.prod.yml up -d --build`
5. Open `https://your-domain` and sign in with the owner email and password from `.env`.

The HTTPS certificate is created automatically. The app refuses to start if a secret is weak; see why with
`docker compose -f docker-compose.prod.yml logs backend`.

## Before real customers
- Change the email password and database password that were written inside the old code. Treat them as leaked.
- Send yourself an invitation and a password reset to check email.
- AI features: a server on the internet cannot reach an Ollama on your office network
  (192.168.x.x). Choose Claude or a hosted model in "AI settings".
- Keep a copy of `.env` somewhere safe. If `SECRET_KEY` changes, everyone signs in again and
  saved AI keys must be entered again.

## Selling: sign-up and payment
Sign-up is closed and nothing is charged until you do this.

1. Create a Razorpay account and ask for **Subscriptions** to be turned on. Start in **test mode**.
2. In Razorpay, create API keys. Put the key ID and secret in `.env`.
3. In Razorpay, add a webhook to `https://your-domain/api/billing/webhook`, choose all the
   `subscription.*` events, and set a secret. Put the same secret in `.env` as `RAZORPAY_WEBHOOK_SECRET`.
4. Run step 4 of "Start it" again.
5. Sign in as the owner, open **Billing**, set the Basic and Premium prices and trial length, and check that
   "Anyone can sign up their company" is ticked (it is unless you turned it off).
6. With test keys, sign up a company, subscribe with a Razorpay test card, and check that the
   company shows as subscribed. Try UPI too. Then switch to live keys.

When you change from test to live keys, change the price once and change it back, so that a new
plan is made in the live account. Make any test company free, or delete it, before switching.

Plans:

| Plan | Price | Includes |
|---|---|---|
| Free | ₹0 | Up to 10 users, 2 projects, boards, sprints, timeline, calendar, backlog, tickets, bugs |
| Basic | per user a month | No user or project limit, team chat, client access, bug report downloads |
| Premium | per user a month | Basic plus AI: ticket suggestions, AI Fix, requirement reading |

- Set both prices on the owner's **Billing** page. To change the free limits, set `FREE_USERS` and
  `FREE_PROJECTS` for the backend. The home page and billing page follow them.
- A new company gets Premium as a trial (up to 10 users), then moves to Free by itself. No card is needed.
- A company with more users than Free allows, and not paying (after 3 days for a late renewal), can read
  everything but cannot change anything until it pays or removes users.
- Companies you create yourself have everything and are not billed. Clients do not count as users.
- Razorpay cannot change a UPI subscription, so for a new plan or seat count the customer approves a new
  one and the old one is stopped at the end of its month.
- A subscription lasts 5 years, then the customer subscribes again.
- Refunds, and GST tax invoices, are not handled by the app. Do refunds in Razorpay and ask your
  accountant about invoices.
- Razorpay usually asks for terms, privacy, refund and contact pages before it activates an account.

## Backups
A backup of the database and uploaded files is made at start and then daily, in `./backups`, and kept 14 days.
**They are on the same server. Copy them to another machine or cloud storage every day.**

- Back up now: `docker compose -f docker-compose.prod.yml exec backup sh /backup.sh once`
- Restore: `sh deploy/restore.sh 2026-01-31_020000` (the date and time in the file names).
  The database you had is kept as `avarta_before_...`; delete it once you are happy.

## Moving your existing data
Do this once, before anyone uses the new server. It replaces the new, empty database with yours.

On the old machine: `pg_dump --format=custom --file=old.dump YOUR_DATABASE_URL`

On the new server, after "Start it", with `old.dump` and the old `uploads` folder copied into this folder:

```
dc="docker compose -f docker-compose.prod.yml"
$dc stop backend backup
$dc up -d db
$dc cp old.dump db:/tmp/old.dump
$dc exec -T db dropdb -U avarta avarta
$dc exec -T db createdb -U avarta avarta
$dc exec -T db pg_restore --no-owner -U avarta -d avarta /tmp/old.dump
$dc up -d
$dc cp uploads/. backend:/app/uploads
$dc exec -T --user root backend chown -R app uploads
```

Then deactivate any demo users and change the passwords of any account that used a default one.

## Updating to a new version
Back up, copy the new code over (keep `.env` and `backups`), then run step 4 again.

## What was tested
On a 4 CPU test machine, with a self-signed certificate:
- Full start, sign in, every main screen, chat, live notifications, a file upload and its private link.
- Data survives a restart. Backup and restore. Upgrading a database made by your original code.
- Weak settings stop the app from starting. 84 automated tests passed on Python 3.12.
- Sign-up, trial, subscribing, the payment notification and the end of a trial, with stand-ins for
  Razorpay and email. 90 automated tests pass on Python 3.12.
- 50 people with chat open: typical reply 34 ms, no errors. With 100 people hitting it in
  synchronised waves, replies slowed to about 2 seconds.

Not tested: your server and domain, a real HTTPS certificate, real email, **a real Razorpay account**,
a real AI model or GitHub.
The test machine could not download one system library the normal way, so it was copied in for the test.

## Limits to know before selling
- The app runs as one process, so one server has a fixed ceiling. Going past it needs a shared
  message service (such as Redis) for live updates and rate limits.
- Sign-up has a limit per network address but no CAPTCHA. Add one if bots find it.
- No outside security test has been done. Get one before customers store sensitive data.
- There is no uptime alerting. Point a monitoring service at `https://your-domain/api/health`.
- You will also need your own terms of service and privacy policy.

## AI keys

The platform's AI (Super Admin, AI settings) is used by every company with AI in its plan. A company admin on
such a plan can instead paste their own Claude or OpenAI key under AI settings. Reading requirement documents
uses the same choice; with no AI chosen at all it still uses the OptGPT server in `backend/ai_agent/config.py`.

## Enquiries and help

The **24/7 Help** button and the **Get Basic** and **Get Premium** buttons email you what the person typed. Set
`SUPPORT_EMAIL` to the address that should receive them; without it they go to `SMTP_MAIL`. Keep the "24/7"
wording only if you can answer around the clock, or change it in `frontend/src/components/support/`.

## Import

Admins, project managers and scrum masters can bring tickets in from a Jira CSV export or an .xlsx sheet
(**Import** in the menu). It shows a preview first, skips tickets already imported, and does not run AI on them.
Attachments, subtask nesting and sprint dates are not carried over.

## AI Fix and tests

- The customer connects a repository under Repositories with a fine-grained token: Contents and Pull requests (read and write) and Actions (read).
- Their GitHub Actions must run on pull requests. Without that, the fix is marked "Not tested".
- When a test fails, AI corrects the same pull request, at most 3 tries in all. It never merges.
- Those tests run code that AI wrote, so they should only have test passwords and keys.
- The end of the failed test log is sent to the AI provider along with the code it reads.
- Every try uses your AI key unless the company added its own.
