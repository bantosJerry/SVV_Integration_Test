const express = require('express');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const app = express();
app.use(express.json());

const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     process.env.DB_PORT     || 5432,
  database: process.env.DB_NAME     || 'authdb',
  user:     process.env.DB_USER     || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
});

async function initDB() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id            VARCHAR(36)  PRIMARY KEY,
      username      VARCHAR(50)  NOT NULL UNIQUE,
      email         VARCHAR(100),
      password_hash VARCHAR(255) NOT NULL,
      role          VARCHAR(20)  NOT NULL DEFAULT 'USER',
      created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
      updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
    );
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS session_tokens (
      id         VARCHAR(36)  PRIMARY KEY,
      user_id    VARCHAR(36)  NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token      VARCHAR(128) NOT NULL UNIQUE,
      expires_at TIMESTAMPTZ  NOT NULL,
      created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
    );
  `);
  console.log('Database schema ready.');
}

function uuid() { return crypto.randomUUID(); }

function errorBody(status, error, message) {
  return { status, error, message, timestamp: new Date().toISOString() };
}

function userResponse(row) {
  return {
    id:           row.id,
    username:     row.username,
    email:        row.email || null,
    role:         row.role,
    // ───────────────────────────────────────────────────────────────────
    // BUG 1 (Section 8.3 — Security): password_hash is included in the
    // response. Test 01 asserts the word "password" must NOT appear in
    // the response body. This test will FAIL and expose the defect.
    // ───────────────────────────────────────────────────────────────────
    password_hash: row.password_hash,
    createdAt:    row.created_at,
    updatedAt:    row.updated_at,
  };
}

// ── POST /api/v1/users ────────────────────────────────────────────────────────
app.post('/api/v1/users', async (req, res) => {
  const { username, password, email } = req.body;

  if (!username || username.trim().length < 3) {
    return res.status(400).json(errorBody(400, 'Bad Request',
      'username: must be at least 3 characters'));
  }
  if (!password || password.length < 8) {
    return res.status(400).json(errorBody(400, 'Bad Request',
      'password: must be at least 8 characters'));
  }

  try {
    // ─────────────────────────────────────────────────────────────────────
    // BUG 2 (Section 8.1 — Unique Constraint): The duplicate check is
    // missing. The DB unique constraint fires instead, which throws an
    // unhandled exception → 500 Internal Server Error.
    // Test 03 asserts 409 Conflict. This test will FAIL.
    // ─────────────────────────────────────────────────────────────────────

    const id   = uuid();
    const hash = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (id, username, email, password_hash)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [id, username, email || null, hash]
    );

    return res.status(201).json(userResponse(result.rows[0]));
  } catch (err) {
    // Raw DB error leaks to the client — no proper error mapping
    return res.status(500).json(errorBody(500, 'Internal Server Error', err.message));
  }
});

// ── GET /api/v1/users/:id ─────────────────────────────────────────────────────
app.get('/api/v1/users/:id', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM users WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json(errorBody(404, 'Not Found',
        `User not found with id: ${req.params.id}`));
    }
    return res.json(userResponse(result.rows[0]));
  } catch (err) {
    return res.status(500).json(errorBody(500, 'Internal Server Error', err.message));
  }
});

// ── PUT /api/v1/users/:id ─────────────────────────────────────────────────────
app.put('/api/v1/users/:id', async (req, res) => {
  const { username, email } = req.body;
  try {
    const found = await pool.query(
      'SELECT * FROM users WHERE id = $1', [req.params.id]);
    if (found.rows.length === 0) {
      return res.status(404).json(errorBody(404, 'Not Found',
        `User not found with id: ${req.params.id}`));
    }

    const current = found.rows[0];

    // ───────────────────────────────────────────────────────────────────
    // BUG 3 (Section 8.1 — Stale Read / Wrong Update Logic):
    // When only email is sent, the username is set to undefined instead
    // of keeping the current value. This overwrites the username with
    // NULL, breaking the NOT NULL constraint or corrupting the data.
    // Test 07 asserts the username is unchanged after an email-only
    // update. This test will FAIL.
    // ───────────────────────────────────────────────────────────────────
    const newUsername = username;          // BUG: should be: username || current.username
    const newEmail    = email !== undefined ? email : current.email;

    const result = await pool.query(
      `UPDATE users SET username = $1, email = $2, updated_at = NOW()
       WHERE id = $3 RETURNING *`,
      [newUsername, newEmail, req.params.id]
    );
    return res.json(userResponse(result.rows[0]));
  } catch (err) {
    return res.status(500).json(errorBody(500, 'Internal Server Error', err.message));
  }
});

// ── DELETE /api/v1/users/:id ──────────────────────────────────────────────────
app.delete('/api/v1/users/:id', async (req, res) => {
  try {
    const result = await pool.query(
      'DELETE FROM users WHERE id = $1 RETURNING id', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json(errorBody(404, 'Not Found',
        `User not found with id: ${req.params.id}`));
    }
    return res.status(204).send();
  } catch (err) {
    return res.status(500).json(errorBody(500, 'Internal Server Error', err.message));
  }
});

// ── POST /api/v1/auth/login ───────────────────────────────────────────────────
app.post('/api/v1/auth/login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json(errorBody(400, 'Bad Request',
      'username and password are required'));
  }

  try {
    const result = await pool.query(
      'SELECT * FROM users WHERE username = $1', [username]);

    if (result.rows.length === 0) {
      // ─────────────────────────────────────────────────────────────────
      // BUG 4 (Section 8.3 — Username Enumeration):
      // Returns "User not found" when the username doesn't exist, leaking
      // the fact that this username is not registered.
      // Test 06 asserts the message must NOT say "not found".
      // This test will FAIL.
      // ─────────────────────────────────────────────────────────────────
      return res.status(401).json(errorBody(401, 'Unauthorized',
        `User '${username}' not found`));
    }

    const user  = result.rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);

    if (!valid) {
      return res.status(401).json(errorBody(401, 'Unauthorized',
        'Invalid username or password'));
    }

    const token     = crypto.randomBytes(48).toString('base64url');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await pool.query(
      `INSERT INTO session_tokens (id, user_id, token, expires_at)
       VALUES ($1, $2, $3, $4)`,
      [uuid(), user.id, token, expiresAt]
    );

    return res.json({ token, userId: user.id, expiresAt: expiresAt.toISOString() });
  } catch (err) {
    return res.status(500).json(errorBody(500, 'Internal Server Error', err.message));
  }
});

app.get('/health', (req, res) => res.json({ status: 'ok' }));

const PORT = process.env.PORT || 8080;
initDB()
  .then(() => app.listen(PORT, () =>
    console.log(`AuthService (BUGGY VERSION) running on port ${PORT}`)))
  .catch(err => { console.error('Startup failed:', err); process.exit(1); });
