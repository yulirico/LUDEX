const express = require('express');
const bcrypt = require('bcryptjs');
const { randomUUID } = require('crypto');
const db = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');
const { cleanText } = require('../middleware/validate');
const { CONTENT_DEFINITIONS, validateContent } = require('../services/contentValidation');

const router = express.Router();
router.use(requireAuth, requireRole('admin'));

async function initializeStudentProgress(tx, userId) {
  await tx.prepare(
    'INSERT INTO student_points (user_id, total_points) VALUES (?, 0) ON CONFLICT DO NOTHING'
  ).run(userId);
  const levels = await tx.prepare('SELECT id, game_id, order_index FROM levels').all();
  const insertProgress = tx.prepare(`
    INSERT INTO student_progress (user_id, game_id, level_id, unlocked)
    VALUES (?, ?, ?, ?)
    ON CONFLICT (user_id, level_id) DO NOTHING
  `);
  await Promise.all(levels.map(level =>
    insertProgress.run(userId, level.game_id, level.id, level.order_index === 1 ? 1 : 0)
  ));
}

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
  const userId = await db.transaction(async tx => {
    const info = await tx.prepare(`
      INSERT INTO users (username, password_hash, full_name, role, group_name)
      VALUES (?, ?, ?, ?, ?)
      RETURNING id
    `).run(cleanUsername, hash, cleanName, role, cleanGroup || null);

    if (role === 'student') await initializeStudentProgress(tx, info.lastInsertRowid);
    return info.lastInsertRowid;
  });

  res.status(201).json({ id: userId });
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
  const cleanName = full_name === undefined ? user.full_name : cleanText(full_name, 200);
  const cleanGroup = group_name === undefined ? user.group_name : cleanText(group_name, 50);
  const newRole = role === undefined ? user.role : role;
  const passwordHash = password ? await bcrypt.hash(password, 10) : null;

  await db.transaction(async tx => {
    await tx.prepare(`
      UPDATE users SET
        full_name = ?,
        role = ?,
        group_name = ?,
        password_hash = COALESCE(?, password_hash)
      WHERE id = ?
    `).run(
      cleanName,
      newRole,
      newRole === 'admin' ? null : cleanGroup || null,
      passwordHash,
      req.params.id
    );

    if (user.role !== 'student' && newRole === 'student') {
      await initializeStudentProgress(tx, req.params.id);
    }
  });
  res.json({ ok: true });
}));

router.delete('/users/:id', asyncHandler(async (req, res) => {
  if (Number(req.params.id) === req.user.id) {
    return res.status(400).json({ error: 'No puedes eliminar tu propia cuenta' });
  }
  const user = await db.prepare('SELECT id FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

  await db.transaction(async tx => {
    await tx.prepare('DELETE FROM student_progress WHERE user_id = ?').run(req.params.id);
    await tx.prepare('DELETE FROM practice_results WHERE user_id = ?').run(req.params.id);
    await tx.prepare('DELETE FROM student_points WHERE user_id = ?').run(req.params.id);
    await tx.prepare('DELETE FROM student_point_rewards WHERE user_id = ?').run(req.params.id);
    await tx.prepare('DELETE FROM student_achievements WHERE user_id = ?').run(req.params.id);
    await tx.prepare('DELETE FROM challenge_attempts WHERE user_id = ?').run(req.params.id);
    await tx.prepare('DELETE FROM diagnostic_results WHERE user_id = ?').run(req.params.id);
    await tx.prepare('DELETE FROM discovery_attempts WHERE user_id = ?').run(req.params.id);
    await tx.prepare('DELETE FROM library_progress WHERE user_id = ?').run(req.params.id);
    await tx.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  });
  res.json({ ok: true });
}));

router.get('/content', asyncHandler(async (req, res) => {
  const [games, levels, challenges, diagnosticQuestions, practiceQuestions, discoveryActivities, libraryLessons] = await Promise.all([
    db.prepare('SELECT id, name FROM games ORDER BY name').all(),
    db.prepare('SELECT * FROM levels ORDER BY game_id, order_index').all(),
    db.prepare('SELECT * FROM challenges ORDER BY level_id, order_index').all(),
    db.prepare('SELECT * FROM diagnostic_questions ORDER BY order_index').all(),
    db.prepare('SELECT * FROM practice_questions ORDER BY level_id, order_index').all(),
    db.prepare('SELECT * FROM discovery_activities ORDER BY category, title').all(),
    db.prepare('SELECT * FROM library_lessons ORDER BY category, title').all()
  ]);
  const decode = (rows, fields) => rows.map(row => ({
    ...row,
    ...Object.fromEntries(fields.map(field => [field, JSON.parse(row[field])]))
  }));
  res.json({
    games,
    levels,
    challenges: decode(challenges, ['options']),
    diagnostic_questions: decode(diagnosticQuestions, ['options']),
    practice_questions: decode(practiceQuestions, ['options']),
    discovery_activities: decode(discoveryActivities, ['options']),
    library_lessons: decode(libraryLessons, ['content', 'answers'])
  });
}));

function contentError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function validateContentReferences(type, value) {
  if (type === 'levels') {
    const game = await db.prepare('SELECT id FROM games WHERE id = ?').get(value.game_id);
    if (!game) throw contentError(400, 'El módulo seleccionado no existe.');
  }
  if (type === 'challenges' || type === 'practice_questions') {
    const level = await db.prepare('SELECT id FROM levels WHERE id = ?').get(value.level_id);
    if (!level) throw contentError(400, 'El nivel seleccionado no existe.');
  }
}

function databaseValues(type, value, fields) {
  const definition = CONTENT_DEFINITIONS[type];
  return fields.map(field => definition.jsonFields?.includes(field)
    ? JSON.stringify(value[field])
    : value[field]);
}

async function updateContentRecord(type, id, body) {
  const definition = CONTENT_DEFINITIONS[type];
  if (!definition) throw contentError(404, 'Tipo de contenido no encontrado.');
  const existing = await db.prepare(`SELECT * FROM ${definition.table} WHERE id = ?`).get(id);
  if (!existing) throw contentError(404, 'Contenido no encontrado.');

  const input = { ...body };
  for (const field of definition.jsonFields || []) {
    if (typeof input[field] === 'string') {
      try {
        input[field] = JSON.parse(input[field]);
      } catch {
        throw contentError(400, `El campo ${field} no tiene un formato válido.`);
      }
    } else if (input[field] === undefined) {
      input[field] = JSON.parse(existing[field]);
    }
  }
  for (const field of definition.fields) {
    if (input[field] === undefined) input[field] = existing[field];
  }
  if (type === 'levels' &&
      (input.game_id !== existing.game_id || Number(input.order_index) !== existing.order_index)) {
    throw contentError(400, 'No se puede cambiar el módulo ni el orden de un nivel existente.');
  }

  const validation = validateContent(type, input);
  if (validation.error) throw contentError(400, validation.error);
  await validateContentReferences(type, validation.value);
  const fields = definition.updateFields;
  const values = databaseValues(type, validation.value, fields);
  const assignments = fields.map(field => `${field} = ?`).join(', ');
  await db.prepare(`UPDATE ${definition.table} SET ${assignments} WHERE id = ?`)
    .run(...values, id);
}

router.post('/content/:type', asyncHandler(async (req, res) => {
  const { type } = req.params;
  const definition = CONTENT_DEFINITIONS[type];
  if (!definition) return res.status(404).json({ error: 'Tipo de contenido no encontrado.' });

  const validation = validateContent(type, req.body);
  if (validation.error) return res.status(400).json({ error: validation.error });
  const value = validation.value;
  await validateContentReferences(type, value);

  if (['levels', 'challenges', 'practice_questions'].includes(type)) {
    const orderConflict = type === 'levels'
      ? await db.prepare('SELECT 1 FROM levels WHERE game_id = ? AND order_index = ?').get(value.game_id, value.order_index)
      : await db.prepare(`SELECT 1 FROM ${definition.table} WHERE level_id = ? AND order_index = ?`).get(value.level_id, value.order_index);
    if (orderConflict) return res.status(409).json({ error: 'Ya existe contenido con ese orden en el módulo o nivel.' });
  }

  const id = randomUUID();
  const fields = ['id', ...definition.fields];
  const values = [id, ...databaseValues(type, value, definition.fields)];

  if (type === 'levels') {
    await db.transaction(async tx => {
      await tx.prepare(`
        INSERT INTO levels (${fields.join(', ')})
        VALUES (${fields.map(() => '?').join(', ')})
      `).run(...values);
      const students = await tx.prepare("SELECT id FROM users WHERE role = 'student'").all();
      const insertProgress = tx.prepare(`
        INSERT INTO student_progress (user_id, game_id, level_id, unlocked)
        VALUES (?, ?, ?, ?)
        ON CONFLICT (user_id, level_id) DO NOTHING
      `);
      await Promise.all(students.map(student =>
        insertProgress.run(student.id, value.game_id, id, value.order_index === 1 ? 1 : 0)
      ));
    });
  } else {
    await db.prepare(`
      INSERT INTO ${definition.table} (${fields.join(', ')})
      VALUES (${fields.map(() => '?').join(', ')})
    `).run(...values);
  }
  res.status(201).json({ id });
}));

router.put('/content/challenges/:id', asyncHandler(async (req, res) => {
  const existing = await db.prepare('SELECT * FROM challenges WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Reto no encontrado.' });
  const current = {
    ...existing,
    options: JSON.parse(existing.options),
    ...req.body
  };
  delete current.id;
  const validation = validateContent('challenges', current);
  if (validation.error) return res.status(400).json({ error: validation.error });
  await validateContentReferences('challenges', validation.value);
  const fields = CONTENT_DEFINITIONS.challenges.updateFields;
  const values = databaseValues('challenges', validation.value, fields);
  const assignments = fields.map(field => `${field} = ?`).join(', ');
  await db.prepare(`UPDATE challenges SET ${assignments} WHERE id = ?`)
    .run(...values, req.params.id);
  res.json({ ok: true });
}));

router.put('/content/:type/:id', asyncHandler(async (req, res) => {
  await updateContentRecord(req.params.type, req.params.id, req.body);
  res.json({ ok: true });
}));

router.delete('/content/:type/:id', asyncHandler(async (req, res) => {
  const { type, id } = req.params;
  const definition = CONTENT_DEFINITIONS[type];
  if (!definition) return res.status(404).json({ error: 'Tipo de contenido no encontrado.' });
  const existing = await db.prepare(`SELECT * FROM ${definition.table} WHERE id = ?`).get(id);
  if (!existing) return res.status(404).json({ error: 'Contenido no encontrado.' });

  let history = 0;
  if (type === 'levels') {
    const [challengeHistory, practiceHistory, progressHistory] = await Promise.all([
      db.prepare(`
        SELECT COUNT(*) AS count FROM challenge_attempts ca
        JOIN challenges c ON c.id = ca.challenge_id
        WHERE c.level_id = ?
      `).get(id),
      db.prepare('SELECT COUNT(*) AS count FROM practice_results WHERE level_id = ?').get(id),
      db.prepare(`
        SELECT COUNT(*) AS count FROM student_progress
        WHERE level_id = ? AND (completed = 1 OR stage <> 'learn' OR best_score > 0)
      `).get(id)
    ]);
    history = Number(challengeHistory.count) + Number(practiceHistory.count) + Number(progressHistory.count);
    if (history) return res.status(409).json({ error: 'No se puede eliminar este nivel porque tiene progreso o intentos registrados.' });
    await db.transaction(async tx => {
      await tx.prepare('DELETE FROM student_progress WHERE level_id = ?').run(id);
      await tx.prepare('DELETE FROM challenges WHERE level_id = ?').run(id);
      await tx.prepare('DELETE FROM practice_questions WHERE level_id = ?').run(id);
      await tx.prepare('DELETE FROM levels WHERE id = ?').run(id);
    });
  } else {
    if (type === 'challenges') {
      history = Number((await db.prepare('SELECT COUNT(*) AS count FROM challenge_attempts WHERE challenge_id = ?').get(id)).count);
    } else if (type === 'practice_questions') {
      history = Number((await db.prepare('SELECT COUNT(*) AS count FROM practice_results WHERE level_id = ?').get(existing.level_id)).count);
    } else if (type === 'discovery_activities') {
      history = Number((await db.prepare('SELECT COUNT(*) AS count FROM discovery_attempts WHERE activity_id = ?').get(id)).count);
    } else if (type === 'library_lessons') {
      history = Number((await db.prepare('SELECT COUNT(*) AS count FROM library_progress WHERE lesson_id = ?').get(id)).count);
    } else if (type === 'diagnostic_questions') {
      history = Number((await db.prepare('SELECT COUNT(*) AS count FROM diagnostic_results').get()).count);
    }
    if (history) return res.status(409).json({ error: 'No se puede eliminar este contenido porque hay actividad estudiantil asociada.' });
    await db.prepare(`DELETE FROM ${definition.table} WHERE id = ?`).run(id);
  }
  res.json({ ok: true });
}));

module.exports = router;