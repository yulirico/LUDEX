const express = require('express');
const db = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');

const router = express.Router();
router.use(requireAuth, requireRole('teacher', 'admin'));

router.get('/summary', asyncHandler(async (req, res) => {
  const group = req.query.group || null;
  const students = await (group
    ? db.prepare("SELECT id, username, full_name, group_name FROM users WHERE role='student' AND group_name = ?").all(group)
    : db.prepare("SELECT id, username, full_name, group_name FROM users WHERE role='student'").all());

  const totalLevels = (await db.prepare('SELECT COUNT(*) c FROM levels').get()).c;

  const rows = await Promise.all(students.map(async s => {
    const completedLevels = (await db.prepare('SELECT COUNT(*) c FROM student_progress WHERE user_id = ? AND completed = 1').get(s.id)).c;
    const points = await db.prepare('SELECT total_points FROM student_points WHERE user_id = ?').get(s.id);
    const attempts = await db.prepare('SELECT correct FROM challenge_attempts WHERE user_id = ?').all(s.id);
    const accuracy = attempts.length ? Math.round((attempts.filter(a => a.correct).length / attempts.length) * 100) : null;
    return {
      ...s,
      completed_levels: completedLevels,
      total_levels: totalLevels,
      total_points: points ? points.total_points : 0,
      accuracy_percent: accuracy
    };
  }));

  const withAcc = rows.filter(r => r.accuracy_percent !== null);
  const groupAverage = withAcc.length ? Math.round(withAcc.reduce((a, r) => a + r.accuracy_percent, 0) / withAcc.length) : null;

  const topicStats = await db.prepare(`
    SELECT c.topic as topic, ca.correct as correct
    FROM challenge_attempts ca
    JOIN challenges c ON c.id = ca.challenge_id
    JOIN users u ON u.id = ca.user_id
    ${group ? 'WHERE u.group_name = ?' : ''}
  `).all(...(group ? [group] : []));
  const byTopic = {};
  topicStats.forEach(t => {
    byTopic[t.topic] = byTopic[t.topic] || { total: 0, correct: 0 };
    byTopic[t.topic].total++;
    if (t.correct) byTopic[t.topic].correct++;
  });
  let hardestTopic = null, hardestRate = 101;
  Object.entries(byTopic).forEach(([topic, v]) => {
    const rate = (v.correct / v.total) * 100;
    if (rate < hardestRate) { hardestRate = rate; hardestTopic = topic; }
  });

  res.json({ students: rows, group_average_accuracy: groupAverage, hardest_topic: hardestTopic });
}));

router.get('/student/:id', asyncHandler(async (req, res) => {
  const student = await db.prepare("SELECT id, username, full_name, group_name FROM users WHERE id = ? AND role='student'").get(req.params.id);
  if (!student) return res.status(404).json({ error: 'Estudiante no encontrado' });

  const progress = await db.prepare(`
    SELECT sp.*, l.title, l.game_id FROM student_progress sp
    JOIN levels l ON l.id = sp.level_id WHERE sp.user_id = ? ORDER BY l.game_id, l.order_index
  `).all(student.id);

  const diagnostic = await db.prepare('SELECT score_percent, taken_at FROM diagnostic_results WHERE user_id = ?').get(student.id);
  const achievements = await db.prepare(`SELECT a.name, a.icon FROM student_achievements sa JOIN achievements a ON a.id = sa.achievement_id WHERE sa.user_id = ?`).all(student.id);
  const points = await db.prepare('SELECT total_points FROM student_points WHERE user_id = ?').get(student.id);
  const attempts = await db.prepare(`
    SELECT ca.correct, ca.attempted_at, c.topic, c.level_id
    FROM challenge_attempts ca
    JOIN challenges c ON c.id = ca.challenge_id
    WHERE ca.user_id = ?
    ORDER BY ca.attempted_at DESC
  `).all(student.id);
  const topicStats = {};
  attempts.forEach(a => {
    topicStats[a.topic] = topicStats[a.topic] || { total: 0, correct: 0 };
    topicStats[a.topic].total += 1;
    if (a.correct) topicStats[a.topic].correct += 1;
  });
  const topics = Object.entries(topicStats).map(([topic, value]) => ({
    topic,
    total_attempts: value.total,
    correct_attempts: value.correct,
    accuracy_percent: Math.round((value.correct / value.total) * 100)
  })).sort((a, b) => a.accuracy_percent - b.accuracy_percent);
  const totalAttempts = attempts.length;
  const correctAttempts = attempts.filter(a => a.correct).length;
  const accuracy = totalAttempts ? Math.round((correctAttempts / totalAttempts) * 100) : null;
  const hardestTopic = topics[0] || null;

  res.json({
    student,
    progress,
    diagnostic: diagnostic || null,
    achievements,
    total_points: points ? points.total_points : 0,
    report: {
      total_attempts: totalAttempts,
      correct_attempts: correctAttempts,
      accuracy_percent: accuracy,
      hardest_topic: hardestTopic,
      topic_breakdown: topics,
      recent_attempts: attempts.slice(0, 20)
    }
  });
}));

module.exports = router;