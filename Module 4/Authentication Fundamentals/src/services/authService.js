const bcrypt = require('bcryptjs');
const prisma = require('../db/prisma');

const BCRYPT_COST = Number(process.env.BCRYPT_COST) || 12;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
// bcrypt only uses the first 72 bytes of a password; reject longer ones
// instead of silently ignoring the rest.
const MAX_PASSWORD_BYTES = 72;

// A real bcrypt hash of a random value, used when the email does not exist so
// login takes the same time either way and does not reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password-placeholder', BCRYPT_COST);

class AuthError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

// Never send passwordHash (or anything else internal) back to the client.
function toSafeUser(user) {
  return { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt };
}

function validateRegistration({ name, email, password }) {
  const details = [];

  if (typeof name !== 'string' || !name.trim()) {
    details.push({ field: 'name', message: 'Name is required' });
  } else if (name.trim().length > 100) {
    details.push({ field: 'name', message: 'Name must be at most 100 characters' });
  }

  if (!EMAIL_PATTERN.test(normalizeEmail(email))) {
    details.push({ field: 'email', message: 'A valid email is required' });
  }

  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    details.push({ field: 'password', message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
  } else if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
    details.push({ field: 'password', message: `Password must be at most ${MAX_PASSWORD_BYTES} bytes` });
  }

  if (details.length > 0) {
    throw new AuthError(400, 'VALIDATION_ERROR', 'Invalid registration data', details);
  }
}

async function register(input = {}) {
  validateRegistration(input);

  const name = input.name.trim();
  const email = normalizeEmail(input.email);

  // Store only a salted bcrypt hash, never the plain password.
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);

  try {
    const user = await prisma.user.create({ data: { name, email, passwordHash } });
    return toSafeUser(user);
  } catch (error) {
    // P2002: unique constraint on email. Relying on the database constraint
    // (not a check-then-insert) also handles two simultaneous sign-ups.
    if (error.code === 'P2002') {
      throw new AuthError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
    }
    throw error;
  }
}

async function login(input = {}) {
  const email = normalizeEmail(input.email);
  const password = typeof input.password === 'string' ? input.password : '';

  if (!email || !password) {
    throw new AuthError(400, 'VALIDATION_ERROR', 'Email and password are required');
  }

  const user = await prisma.user.findUnique({ where: { email } });

  // Always run bcrypt.compare, even for unknown emails, so the response time
  // does not reveal whether an account exists.
  const passwordMatches = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);

  if (!user || !passwordMatches) {
    // One generic message for both cases: never say which part was wrong.
    throw new AuthError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  return toSafeUser(user);
}

module.exports = { register, login, AuthError };
