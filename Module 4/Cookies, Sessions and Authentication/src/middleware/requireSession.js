const sessionStore = require('../session/sessionStore');

const UNAUTHORIZED = { error: { code: 'UNAUTHENTICATED', message: 'Authentication required' } };

// Reads the signed `sid` cookie, resolves it through the server-side store,
// and attaches the identity to the request. Any problem (no cookie, tampered
// signature, unknown or expired session) gets the same generic 401.
module.exports = function requireSession(req, res, next) {
  // signedCookies.sid is `false` when the signature does not match.
  const sid = req.signedCookies && req.signedCookies.sid;
  const session = sid ? sessionStore.get(sid) : null;

  if (!session) {
    return res.status(401).json(UNAUTHORIZED);
  }

  req.session = { id: sid, userId: session.userId, expiresAt: session.expiresAt };
  req.userId = session.userId;
  return next();
};
