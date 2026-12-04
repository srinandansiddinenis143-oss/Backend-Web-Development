const DEFAULT_AVATAR = {
  url: 'https://cdn.aurora-profiles.dev/avatars/default.png',
  initials: '?',
  source: 'fallback',
};

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Retry only transient failures: timeouts (AbortError), 429, 5xx, or network
// errors with no HTTP status. Other 4xx are the caller's fault, so retrying
// them would only repeat the same failure.
function isRetryable(error) {
  if (!error) return false;
  if (error.name === 'AbortError') return true;

  const status = error.status;
  if (status === undefined || status === null) return true; // network error, no response
  if (status === 429) return true;
  if (status >= 500 && status <= 599) return true;
  return false;
}

// Run operation(signal) and abort it if it takes longer than timeoutMs.
async function withTimeout(operation, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await operation(controller.signal);
  } finally {
    // Always clear the timer, on success or failure, so it never fires late.
    clearTimeout(timer);
  }
}

// Run operation, retrying retryable errors with exponential backoff.
async function withRetry(operation, options = {}) {
  const maxAttempts = options.maxAttempts || 3;
  const baseDelayMs = options.baseDelayMs ?? 25;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await operation(attempt);
    } catch (error) {
      const lastAttempt = attempt >= maxAttempts;
      if (lastAttempt || !isRetryable(error)) {
        throw error;
      }
      // Backoff grows each time: 50ms, 100ms, 200ms ... with the default 25ms base.
      await sleep(baseDelayMs * 2 ** attempt);
    }
  }
}

async function getProfileWithAvatar(authorId, avatarClient, options = {}) {
  const timeoutMs = options.timeoutMs || 200;
  const maxAttempts = options.maxAttempts || 3;
  const baseDelayMs = options.baseDelayMs || 25;

  try {
    // Retry wraps timeout: every attempt gets its own fresh timeout.
    const avatar = await withRetry(
      () => withTimeout(signal => avatarClient.getAvatar(authorId, { signal }), timeoutMs),
      { maxAttempts, baseDelayMs }
    );
    return { authorId, avatar, degraded: false };
  } catch (error) {
    // The avatar is optional: fall back locally instead of failing the whole profile.
    return { authorId, avatar: DEFAULT_AVATAR, degraded: true };
  }
}

module.exports = {
  DEFAULT_AVATAR,
  sleep,
  isRetryable,
  withTimeout,
  withRetry,
  getProfileWithAvatar,
};
