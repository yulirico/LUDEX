const jwt = require('jsonwebtoken');
const db = require('../db');

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  throw new Error('Falta configurar JWT_SECRET.');
}

async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'No autenticado' });

  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch (e) {
    return res.status(401).json({ error: 'Sesión inválida o expirada' });
  }

  if (!payload || typeof payload !== 'object' || !Number.isInteger(payload.id)) {
    return res.status(401).json({ error: 'Sesión inválida o expirada' });
  }

  try {
    const user = await db.prepare(
      'SELECT id, username, full_name, role, group_name FROM users WHERE id = ?'
    ).get(payload.id);
    if (!user) return res.status(401).json({ error: 'La cuenta ya no está disponible.' });
    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'No tienes permiso para esta acción' });
    }
    next();
  };
}

module.exports = { requireAuth, requireRole, JWT_SECRET };