# NUTSOE 812 — Week 6 Lab: Integration Defect Log

For each failed test, copy the template below and fill in all fields.

---

## DEF-001 (SAMPLE — Completed as Reference)

| Field | Value |
|---|---|
| **Defect ID** | DEF-001 |
| **Affected Test** | Test 03 — Duplicate User |
| **Endpoint** | POST /api/v1/users |
| **Severity** | HIGH |
| **Status** | OPEN |

**Description:** Sending a duplicate username returns 500 instead of 409.

**Steps to Reproduce:**
1. POST `/api/v1/users` with `{ "username": "alice", "password": "Pass123!" }`
2. POST again with same username
3. Observe HTTP 500

**Actual vs Expected:**

| | |
|---|---|
| **Expected** | 409 Conflict with `{ "status": 409, "message": "Username 'alice' already exists" }` |
| **Actual** | 500 Internal Server Error with stack trace |

**Root Cause Hypothesis:** Unique constraint violation from the database is not being caught and converted to a 409. The error handler needs to intercept this case.

**Evidence:** Newman output: `expected response to have status 409 but got 500`

---

## DEF-002 (TEMPLATE)

| Field | Value |
|---|---|
| **Defect ID** | DEF-002 |
| **Affected Test** | [Test name] |
| **Endpoint** | [method + path] |
| **Severity** | CRITICAL / HIGH / MEDIUM / LOW |
| **Status** | OPEN / FIXED |

**Description:** [What went wrong]

**Steps to Reproduce:**
1.
2.
3.

**Actual vs Expected:**

| | |
|---|---|
| **Expected** | |
| **Actual** | |

**Root Cause Hypothesis:** [Your guess at the cause]

**Evidence:** [Paste Newman failure message here]

---

## Summary Table

| ID | Test | Endpoint | Severity | Status |
|---|---|---|---|---|
| DEF-001 | Test 03 | POST /api/v1/users | HIGH | OPEN |
|  |  |  |  |  |

---
*Severity guide: CRITICAL = security bypass / data corruption | HIGH = wrong status code / data not persisted | MEDIUM = wrong message / missing field | LOW = performance / cosmetic*
