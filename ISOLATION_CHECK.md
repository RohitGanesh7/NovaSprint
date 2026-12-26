# Company separation check

`backend/tests/test_isolation_sweep.py` creates two companies, then calls every HTTP
endpoint as company B (admin, developer, tester and client) using company A's ids.
It fails if B can read A's data, change it, or attach anything to it.
Run it again after adding endpoints.

Found and fixed:
- A project could be given another company's client, who would then see that project.
- Three pages crashed (not leaks): "My tasks" on the developer dashboard, the project
  report, and a client asking for another project's sprints.

By design: the Super Admin (the platform owner) sees all companies, and all companies
share one database, so whoever can open the database can read everything.
