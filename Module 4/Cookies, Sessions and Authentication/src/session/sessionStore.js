const crypto = require('crypto');

// Server-side session store: opaque session id -> { userId, expiresAt }.
// Only the id travels in the cookie; no credentials or user data are stored
// in the cookie or in the session record.
const sessions = new Map();

function ttlMs() {
  const value = Number(process.env.SESSION_TTL_MS);
  return Number.isFinite(value) && value > 0 ? value : 60 * 60 * 1000; // default 1h
}

// 32 random bytes: unguessable, and carries no meaning on its own.
function create(userId) {
  const id = crypto.randomBytes(32).toString('base64url');
  const expiresAt = Date.now() + ttlMs();
  sessions.set(id, { userId, expiresAt });
  return { id, expiresAt };
}

// Returns the live session or null. Expired sessions are removed on read.
function get(id) {
  if (typeof id !== 'string' || !id) return null;
  const session = sessions.get(id);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    sessions.delete(id);
    return null;
  }
  return session;
}

function destroy(id) {
  if (typeof id === 'string') sessions.delete(id);
}

module.exports = { create, get, destroy, ttlMs };
