// requireRole(...allowedRoles) returns a middleware that only lets callers with
// one of the allowed roles through. The role is read from req.user (set by
// requireAuth from the signed token) — never from the request body.
module.exports = function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: { code: 'UNAUTHENTICATED', message: 'Authentication required' },
      });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: { code: 'FORBIDDEN', message: 'Insufficient role' },
      });
    }
    return next();
  };
};
