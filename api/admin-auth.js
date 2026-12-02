import crypto from 'node:crypto';

const TOKEN_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const RATE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const MAX_FAILED_ATTEMPTS = 10;
const MAX_BODY_BYTES = 8 * 1024;

// In-memory fallback signing key (used when ADMIN_SESSION_SECRET / ADMIN_PASSCODE are unset)
const fallbackSigningKey = crypto.randomBytes(32);

// One-time claimed admin credential hash when ADMIN_PASSCODE env var is unset
let claimedRecord = null; // { salt: string, hash: Buffer }

// Simple sliding-window brute-force limiter per IP
const failedAttempts = new Map();

function getClientIp(req) {
  const fwd = req.headers?.['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function isRateLimited(ip) {
  const now = Date.now();
  const entry = failedAttempts.get(ip);
  if (!entry) return false;
  if (now - entry.firstAttemptAt > RATE_WINDOW_MS) {
    failedAttempts.delete(ip);
    return false;
  }
  return entry.count >= MAX_FAILED_ATTEMPTS;
}

function recordFailure(ip) {
  const now = Date.now();
  const entry = failedAttempts.get(ip);
  if (!entry || now - entry.firstAttemptAt > RATE_WINDOW_MS) {
    failedAttempts.set(ip, { count: 1, firstAttemptAt: now });
  } else {
    entry.count += 1;
  }
}

function clearFailures(ip) {
  failedAttempts.delete(ip);
}

function getEnvPasscode() {
  const val = process.env.ADMIN_PASSCODE;
  return typeof val === 'string' ? val.trim() : '';
}

function getSigningKey() {
  const explicitSecret = process.env.ADMIN_SESSION_SECRET;
  if (typeof explicitSecret === 'string' && explicitSecret.trim().length >= 16) {
    return Buffer.from(explicitSecret.trim(), 'utf8');
  }
  const envPass = getEnvPasscode();
  if (envPass) {
    return crypto.createHmac('sha256', 'asc-diallore-admin-session-v1').update(envPass).digest();
  }
  return fallbackSigningKey;
}

function createAdminToken() {
  const now = Date.now();
  const payloadObj = {
    role: 'admin',
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningKey()).update(payloadB64).digest('base64url');
  return `${payloadB64}.${sig}`;
}

function verifyAdminToken(token) {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return false;

  const expectedSig = crypto.createHmac('sha256', getSigningKey()).update(payloadB64).digest('base64url');
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return false;
  }

  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (payload?.role !== 'admin' || typeof payload?.exp !== 'number') {
      return false;
    }
    return Date.now() < payload.exp;
  } catch {
    return false;
  }
}

function verifyConstantTimeString(input, expected) {
  const inputHash = crypto.createHash('sha256').update(String(input), 'utf8').digest();
  const expectedHash = crypto.createHash('sha256').update(String(expected), 'utf8').digest();
  return crypto.timingSafeEqual(inputHash, expectedHash);
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64);
  return { salt, hash };
}

function verifyScryptPassword(password, record) {
  if (!record || !record.salt || !record.hash) return false;
  const derived = crypto.scryptSync(password, record.salt, 64);
  return derived.length === record.hash.length && crypto.timingSafeEqual(derived, record.hash);
}

function sendJson(res, statusCode, data) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return new Promise((resolve, reject) => {
    let raw = '';
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Body too large'));
        return;
      }
      raw += chunk.toString('utf8');
    });
    req.on('end', () => {
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve({});
      }
    });
    req.on('error', reject);
  });
}

function getBearerToken(req) {
  const auth = req.headers?.authorization || req.headers?.Authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return '';
}

export default async function handler(req, res) {
  const envPass = getEnvPasscode();
  const configured = Boolean(envPass);
  const claimed = configured || Boolean(claimedRecord);

  if (req.method === 'GET') {
    const token = getBearerToken(req);
    const authenticated = token ? verifyAdminToken(token) : false;
    return sendJson(res, 200, {
      configured,
      claimed,
      authenticated,
    });
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }

  const ip = getClientIp(req);
  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return sendJson(res, 413, { error: 'Payload too large' });
  }

  const action = typeof body?.action === 'string' ? body.action : 'login';

  if (action === 'claim') {
    if (configured || claimedRecord) {
      return sendJson(res, 409, { error: 'Un mot de passe administrateur est déjà configuré.' });
    }
    const pwd = typeof body?.password === 'string' ? body.password.trim() : '';
    if (pwd.length < 6) {
      return sendJson(res, 400, { error: 'Le mot de passe doit contenir au moins 6 caractères.' });
    }
    claimedRecord = hashPassword(pwd);
    const token = createAdminToken();
    return sendJson(res, 200, { ok: true, token, configured: false, claimed: true });
  }

  if (action === 'change') {
    const token = getBearerToken(req);
    if (!verifyAdminToken(token)) {
      return sendJson(res, 401, { error: 'Session administrateur expirée ou invalide.' });
    }
    if (configured) {
      return sendJson(res, 409, {
        error: 'Le mot de passe est défini via la variable serveur ADMIN_PASSCODE (Vercel / Secrets).',
      });
    }
    const newPwd = typeof body?.newPassword === 'string' ? body.newPassword.trim() : '';
    if (newPwd.length < 6) {
      return sendJson(res, 400, { error: 'Le nouveau mot de passe doit contenir au moins 6 caractères.' });
    }
    claimedRecord = hashPassword(newPwd);
    const freshToken = createAdminToken();
    return sendJson(res, 200, { ok: true, token: freshToken });
  }

  // Default: action === 'login'
  if (isRateLimited(ip)) {
    return sendJson(res, 429, { error: 'Trop de tentatives. Veuillez réessayer dans quelques minutes.' });
  }

  const password = typeof body?.password === 'string' ? body.password.trim() : '';
  if (!password) {
    return sendJson(res, 400, { error: 'Veuillez saisir un mot de passe.' });
  }

  if (!configured && !claimedRecord) {
    return sendJson(res, 409, {
      error: 'Aucun mot de passe administrateur configuré. Définissez d’abord votre accès.',
    });
  }

  const valid = configured
    ? verifyConstantTimeString(password, envPass)
    : verifyScryptPassword(password, claimedRecord);

  if (!valid) {
    recordFailure(ip);
    return sendJson(res, 401, { error: 'Mot de passe administrateur incorrect.' });
  }

  clearFailures(ip);
  const token = createAdminToken();
  return sendJson(res, 200, { ok: true, token, configured, claimed: true });
}
