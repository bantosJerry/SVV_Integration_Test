# NUTSOE 812 — Week 6 Lab
## Contract Testing: Validating API-to-Database Integrity

**Only requirement: Docker Desktop must be installed and running.**

---

## How This Lab Works

The lab has two phases — this is what makes the tests real:

| Phase | What you do | Expected result |
|---|---|---|
| **Phase 1** | Run tests against the **buggy** API | Tests **FAIL** — revealing real defects |
| **Phase 2** | Switch to the **fixed** API, re-run | Tests **PASS** — defects are resolved |

The `docker-compose.yml` file has one line you change between phases:

```yaml
SERVER_FILE: server.buggy.js   # Phase 1
SERVER_FILE: server.fixed.js   # Phase 2
```

---

## The 4 Planted Bugs

These are real integration defect categories from Section 8 of the lecture notes:

| Bug | Lecture Section | What is wrong | Which test catches it |
|-----|----------------|--------------|----------------------|
| BUG 1 | 8.3 Security | `password_hash` is returned in the API response | Test 01 |
| BUG 2 | 8.1 Constraint | Duplicate username returns 500 instead of 409 | Test 03 |
| BUG 3 | 8.1 Data Integrity | Email-only update wipes the username to null | Test 07 |
| BUG 4 | 8.3 Auth | Wrong username returns "User not found" — leaks existence | Test 06 |

---

## Phase 1 — Run Tests, Watch Them Fail

**Start everything (buggy API is the default)**
```bash
docker compose up --build -d
```

Wait about 10 seconds, then verify the API is up:
```bash
curl http://localhost:8080/health
```

**Run the tests**
```bash
docker compose run --rm newman
```

You will see 4 failing tests in the terminal output. Open `reports/newman-report.html`
in your browser to see the full report with red/green highlights.

**Fill in the Defect Log**

Open `DEFECT_LOG.md` and document each of the 4 failures — actual vs expected
behaviour, and your root cause hypothesis (look at `app/server.buggy.js` to find
the exact lines causing each defect).

---

## Phase 2 — Fix the Bugs, Re-run

**Open `docker-compose.yml` and change one line:**

```yaml
# Before:
SERVER_FILE: server.buggy.js

# After:
SERVER_FILE: server.fixed.js
```

**Restart and re-run**
```bash
docker compose down -v
docker compose up --build -d
docker compose run --rm newman
```

All tests should now pass. Update the Defect Log — mark each defect as FIXED.

---

## Project Structure

```
nutsoe812-lab6/
├── docker-compose.yml               ← change SERVER_FILE here
├── app/
│   ├── server.buggy.js              ← Phase 1: 4 bugs planted
│   ├── server.fixed.js              ← Phase 2: all bugs fixed
│   ├── package.json
│   └── Dockerfile
├── postman/
│   ├── AuthService.postman_collection.json
│   ├── dev.postman_environment.json            ← used by Newman (Docker)
│   └── dev-localhost.postman_environment.json  ← used by Postman GUI
├── reports/                         ← HTML reports land here
└── DEFECT_LOG.md                    ← Task 7: fill this in
```

---

## Using the Postman GUI (optional)

1. Open Postman
2. Import `postman/AuthService.postman_collection.json`
3. Import `postman/dev-localhost.postman_environment.json`
4. Select environment "Development (Postman GUI)" top-right
5. Run Test 01 first — it generates a unique username automatically
6. Run tests in order 01 through 10

---

## Useful Commands

```bash
# Start everything
docker compose up --build -d

# Run tests
docker compose run --rm newman

# View API logs (useful for debugging 500 errors)
docker compose logs api

# Check what is in the database
docker compose exec db psql -U postgres -d authdb -c "SELECT id, username FROM users;"
docker compose exec db psql -U postgres -d authdb -c "SELECT * FROM session_tokens;"

# Full reset (wipes DB)
docker compose down -v
```

---

## API Reference

| Method | Endpoint | Success | Failures |
|--------|----------|---------|---------|
| POST | `/api/v1/users` | 201 | 400 (invalid), 409 (duplicate) |
| GET | `/api/v1/users/:id` | 200 | 404 |
| PUT | `/api/v1/users/:id` | 200 | 404, 409 |
| DELETE | `/api/v1/users/:id` | 204 | 404 |
| POST | `/api/v1/auth/login` | 200 | 401 |
| GET | `/health` | 200 | — |
