var crypto = require('crypto');

var COOKIE_NAME = 'shopledger_session';
var SESSION_TTL_SECONDS = 12 * 60 * 60;

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  var left = Buffer.from(a);
  var right = Buffer.from(b);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function signature(payload, key) {
  return crypto.createHmac('sha256', key).update(payload).digest('base64')
    .replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

exports.createSessionToken = function (key, expiresAtSeconds) {
  if (!key) throw new Error('A configured API key is required');
  var expires = Number(expiresAtSeconds);
  if (!isFinite(expires) || expires <= 0 || Math.floor(expires) !== expires) {
    throw new Error('Session expiry must be a positive integer timestamp');
  }
  var payload = String(expires);
  return payload + '.' + signature(payload, String(key));
};

exports.verifySessionToken = function (token, key, nowSeconds) {
  if (!key || typeof token !== 'string') return false;
  var parts = token.split('.');
  if (parts.length !== 2 || !/^\d+$/.test(parts[0])) return false;

  var expires = Number(parts[0]);
  var now = nowSeconds == null ? Math.floor(Date.now() / 1000) : Number(nowSeconds);
  if (!isFinite(expires) || !isFinite(now) || expires <= now) return false;
  return safeEqual(parts[1], signature(parts[0], String(key)));
};

function readSessionCookie(req) {
  var cookies = (req.headers && req.headers.cookie) || '';
  var parts = cookies.split(';');
  for (var i = 0; i < parts.length; i++) {
    var pair = parts[i].trim().split('=');
    if (pair.shift() === COOKIE_NAME) return pair.join('=');
  }
  return '';
}

function cookieOptions(req) {
  return '; Path=/; HttpOnly; SameSite=Strict' +
    (req.secure ? '; Secure' : '');
}

exports.createLoginHandler = function (apiKey) {
  return function (req, res) {
    if (!apiKey) {
      return res.status(503).json({ error: 'API authentication is not configured; set ADMIN_KEY before starting ShopLedger' });
    }

    var supplied = req.body && req.body.key;
    if (!safeEqual(typeof supplied === 'string' ? supplied : '', String(apiKey))) {
      return res.status(401).json({ error: 'Invalid API key' });
    }

    var expires = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
    var token = exports.createSessionToken(String(apiKey), expires);
    res.setHeader('Set-Cookie', COOKIE_NAME + '=' + token +
      '; Max-Age=' + SESSION_TTL_SECONDS + cookieOptions(req));
    return res.status(200).json({ ok: true });
  };
};

exports.createStatusHandler = function (apiKey) {
  return function (req, res) {
    if (!apiKey) {
      return res.status(503).json({ error: 'API authentication is not configured; set ADMIN_KEY before starting ShopLedger' });
    }
    if (!exports.verifySessionToken(readSessionCookie(req), String(apiKey))) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    return res.status(204).end();
  };
};

exports.createLogoutHandler = function (req, res) {
  res.setHeader('Set-Cookie', COOKIE_NAME + '=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT' + cookieOptions(req));
  return res.status(204).end();
};

exports.createApiMiddleware = function (apiKey) {
  return function (req, res, next) {
    if (!apiKey) {
      return res.status(503).json({ error: 'API authentication is not configured; set ADMIN_KEY before starting ShopLedger' });
    }
    if (!exports.verifySessionToken(readSessionCookie(req), String(apiKey))) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    next();
  };
};

exports.cookieName = COOKIE_NAME;
exports.sessionTtlSeconds = SESSION_TTL_SECONDS;
