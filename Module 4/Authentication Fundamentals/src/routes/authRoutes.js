const express = require('express');
const authService = require('../services/authService');

const router = express.Router();

// Known auth failures become { error: { code, message } } with their status;
// anything else goes to the app's generic 500 handler.
function sendAuthError(error, res, next) {
  if (error instanceof authService.AuthError) {
    const body = { error: { code: error.code, message: error.message } };
    if (error.details) body.error.details = error.details;
    return res.status(error.status).json(body);
  }
  return next(error);
}

router.post('/register', async (req, res, next) => {
  try {
    const user = await authService.register(req.body);
    return res.status(201).json({ user });
  } catch (error) {
    return sendAuthError(error, res, next);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const user = await authService.login(req.body);
    return res.status(200).json({ user });
  } catch (error) {
    return sendAuthError(error, res, next);
  }
});

module.exports = router;
