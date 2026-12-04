const express = require('express');
const bcrypt = require('bcryptjs');
const prisma = require('../db/prisma');
const sessionStore = require('../session/sessionStore');
const requireSession = require('../middleware/requireSession');

const router = express.Router();

// A real hash used when the email is unknown, so login takes the same time
// either way and does not reveal which emails have accounts.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 10);

const INVALID_CREDENTIALS = {
  error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
};

// The same options are used to set AND clear the cookie; a browser only
// removes a cookie when name, path, domain and flags match.
function cookieOptions() {
  return {
    httpOnly: true, // not readable from JavaScript, so XSS cannot steal it
    secure: process.env.COOKIE_SECURE === 'true', // HTTPS only in production
    sameSite: 'lax', // not sent on cross-site POSTs (CSRF protection)
    signed: true, // tampering is detected via COOKIE_SECRET
    path: '/',
  };
}

function toSafeUser(user) {
  return { id: user.id, name: user.name, email: user.email };
}

router.post('/login', async (req, res, next) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Email and password are required' },
      });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    const passwordMatches = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);

    if (!user || !passwordMatches) {
      return res.status(401).json(INVALID_CREDENTIALS);
    }

    // If the client already had a session, end it so an old (possibly planted)
    // id cannot stay valid after login (session fixation).
    const previous = req.signedCookies && req.signedCookies.sid;
    if (previous) sessionStore.destroy(previous);

    const session = sessionStore.create(user.id);
    res.cookie('sid', session.id, { ...cookieOptions(), maxAge: sessionStore.ttlMs() });

    return res.status(200).json({ user: toSafeUser(user) });
  } catch (error) {
    return next(error);
  }
});

router.get('/me', requireSession, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId } });

    // The account may have been deleted after the session was created.
    if (!user) {
      sessionStore.destroy(req.session.id);
      res.clearCookie('sid', cookieOptions());
      return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Authentication required' } });
    }

    return res.status(200).json({ user: toSafeUser(user) });
  } catch (error) {
    return next(error);
  }
});

router.post('/logout', (req, res) => {
  // Destroy the server session first: even if the browser kept the cookie,
  // the id no longer resolves to anything.
  const sid = req.signedCookies && req.signedCookies.sid;
  if (sid) sessionStore.destroy(sid);

  res.clearCookie('sid', cookieOptions());
  // Logout is idempotent: it succeeds whether or not a session existed.
  return res.status(204).send();
});

module.exports = router;
