const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');
const { cleanText, integerInRange } = require('../middleware/validate');

const router = express.Router();
router.use(requireAuth, requireRole('admin'));

router.get('/users', asyncHandler(async (req, res) => {
  const rows = await db.prepare('SELECT id, username, full_name, role, group_name, created_at FROM users ORDER BY role, full_name').all();
  res.json({ users: rows });
}));

router.post('/users', asyncHandler(async (req, res) => {
  const { username, password, full_name, role, group_name } = req.body || {};
  const cleanUsername = cleanText(username, 100);
  const cleanName = cleanText(full_name, 200);
  const cleanGroup = cleanText(group_name, 50);
  if (!cleanUsername || typeof password !== 'string' || password.length < 8 || password.length > 200 || !cleanName || !role) {
    return res.status(400).json({ error: 'Faltan campos obligatorios' });
  }
  if (!['student', 'teacher', 'admin'].includes(role)) {
    return res.status(400).json({ error: 'Rol inválido' });
  }
  const exists = await db.prepare('SELECT id FROM users WHERE username = ?').get(cleanUsername);
  if (exists) return res.status(409).json({ error: 'Ese nombre de usuario ya existe' });

  const hash = await bcrypt.hash(password, 10);
  const info = await db.prepare('INSERT INTO users (username, password_hash, full_name, role, group_name) VALUES (?,?,?,?,?) RETURNING id')
    .run(cleanUsername, hash, cleanName, role, cleanGroup || null);

  if (role === 'student') {
    await db.prepare('INSERT INTO student_points (user_id, total_points) VALUES (?, 0) ON CONFLICT DO NOTHING').run(info.lastInsertRowid);
    const levels = await db.prepare('SELECT id, game_id, order_index FROM levels').all();
    const insProg = db.prepare('INSERT INTO student_progress (user_id, game_id, level_id, unlocked) VALUES (?,?,?,?) ON CONFLICT DO NOTHING');
    await Promise.all(levels.map(l => insProg.run(info.lastInsertRowid, l.game_id, l.id, l.order_index === 1 ? 1 : 0)));
  }

  res.status(201).json({ id: info.lastInsertRowid });
}));

router.put('/users/:id', asyncHandler(async (req, res) => {
  const { full_name, role, group_name, password } = req.body || {};
  if (role !== undefined && !['student', 'teacher', 'admin'].includes(role)) {
    return res.status(400).json({ error: 'Rol inválido' });
  }
  if (full_name !== undefined && !cleanText(full_name, 200)) return res.status(400).json({ error: 'Nombre inválido' });
  if (password !== undefined && (typeof password !== 'string' || password.length < 8 || password.length > 200)) {
    return res.status(400).json({ error: 'La contraseña debe tener entre 8 y 200 caracteres' });
  }
  const user = await db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

await db.prepare(`
  UPDATE users SET
    full_name = COALESCE(?, full_name),
    role = COALESCE(?, role),
    group_name = ?
  WHERE id = ?
`).run(
  full_name,
  role,
  group_name === undefined ? user.group_name : (group_name || null),
  req.params.id
);

  if (password) {
    const hash = await bcrypt.hash(password, 10);
    await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, req.params.id);
  }
  res.json({ ok: true });
}));

router.delete('/users/:id', asyncHandler(async (req, res) => {
  if (Number(req.params.id) === req.user.id) {
    return res.status(400).json({ error: 'No puedes eliminar tu propia cuenta' });
  }
  await db.prepare('DELETE FROM student_progress WHERE user_id = ?').run(req.params.id);
  await db.prepare('DELETE FROM student_points WHERE user_id = ?').run(req.params.id);
  await db.prepare('DELETE FROM student_achievements WHERE user_id = ?').run(req.params.id);
  await db.prepare('DELETE FROM challenge_attempts WHERE user_id = ?').run(req.params.id);
  await db.prepare('DELETE FROM diagnostic_results WHERE user_id = ?').run(req.params.id);
  const info = await db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'Usuario no encontrado' });
  res.json({ ok: true });
}));

router.get('/content', asyncHandler(async (req, res) => {
  const levels = await db.prepare('SELECT * FROM levels ORDER BY game_id, order_index').all();
  const challenges = (await db.prepare('SELECT * FROM challenges ORDER BY level_id, order_index').all())
    .map(c => ({ ...c, options: JSON.parse(c.options) }));
  res.json({ levels, challenges });
}));

router.put('/content/challenges/:id', asyncHandler(async (req, res) => {
  const { prompt, options, correct_index, explanation, hint, points } = req.body || {};
  const challenge = await db.prepare('SELECT * FROM challenges WHERE id = ?').get(req.params.id);
  if (!challenge) return res.status(404).json({ error: 'Reto no encontrado' });
  let optionCount = challenge.options ? JSON.parse(challenge.options).length : 0;
  if (options !== undefined) optionCount = options.length;
  if (prompt !== undefined && !cleanText(prompt, 1000)) return res.status(400).json({ error: 'Pregunta inválida' });
  if (explanation !== undefined && !cleanText(explanation, 1000)) return res.status(400).json({ error: 'Explicación inválida' });
  if (hint !== undefined && (typeof hint !== 'string' || hint.length > 500)) return res.status(400).json({ error: 'Pista inválida' });
  if (options !== undefined) {
    if (!Array.isArray(options) || options.length < 2 || options.length > 6 ||
        options.some(option => !cleanText(option, 300))) {
      return res.status(400).json({ error: 'Las opciones deben ser entre 2 y 6 respuestas válidas' });
    }
  }
  if (correct_index !== undefined) {
    const index = integerInRange(correct_index, 0, optionCount - 1);
    if (index === null) return res.status(400).json({ error: 'Índice de respuesta inválido' });
  }
  if (points !== undefined && integerInRange(points, 1, 1000) === null) {
    return res.status(400).json({ error: 'Los puntos deben estar entre 1 y 1000' });
  }
  await db.prepare(`UPDATE challenges SET
    prompt = COALESCE(?, prompt),
    options = COALESCE(?, options),
    correct_index = COALESCE(?, correct_index),
    explanation = COALESCE(?, explanation),
    hint = COALESCE(?, hint),
    points = COALESCE(?, points)
    WHERE id = ?`)
    .run(prompt, options ? JSON.stringify(options) : null, correct_index, explanation, hint, points, req.params.id);
  res.json({ ok: true });
}));

module.exports = router;