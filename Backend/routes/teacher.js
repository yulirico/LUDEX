const express = require('express');
const db = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');

const router = express.Router();
router.use(requireAuth, requireRole('teacher', 'admin'));

// Los docentes solo pueden consultar el grupo asignado a su cuenta.
async function getAllowedGroup(req) {
  if (req.user.role !== 'teacher') return req.query.group || null;

  const teacher = await db.prepare(
    "SELECT group_name FROM users WHERE id = ? AND role = 'teacher'"
  ).get(req.user.id);

  return teacher?.group_name || null;
}

router.get('/summary', asyncHandler(async (req, res) => {
  const group = await getAllowedGroup(req);
  if (req.user.role === 'teacher' && !group) {
    return res.status(403).json({ error: 'Tu cuenta docente no tiene un grupo asignado. Solicita al administrador que lo configure.' });
  }
  const students = await (group
    ? db.prepare("SELECT id, username, full_name, group_name FROM users WHERE role='student' AND group_name = ?").all(group)
    : db.prepare("SELECT id, username, full_name, group_name FROM users WHERE role='student'").all());

  const totalLevels = (await db.prepare('SELECT COUNT(*)::int AS c FROM levels').get()).c;

  const rows = await Promise.all(students.map(async s => {
    const completedLevels = (await db.prepare('SELECT COUNT(*)::int AS c FROM student_progress WHERE user_id = ? AND completed = 1').get(s.id)).c;
    const points = await db.prepare('SELECT total_points FROM student_points WHERE user_id = ?').get(s.id);
    const attempts = await db.prepare('SELECT correct FROM challenge_attempts WHERE user_id = ?').all(s.id);
    const [practice, library, discovery] = await Promise.all([
      db.prepare(`SELECT COUNT(*)::int AS sessions,
        COALESCE(SUM(correct_count), 0)::int AS correct_answers,
        COALESCE(SUM(total_questions), 0)::int AS questions_answered
        FROM practice_results WHERE user_id = ?`).get(s.id),
      db.prepare('SELECT COUNT(*)::int AS lessons_completed FROM library_progress WHERE user_id = ?').get(s.id),
      db.prepare(`SELECT COUNT(*)::int AS attempts,
        COUNT(*) FILTER (WHERE correct = 1)::int AS correct_attempts
        FROM discovery_attempts WHERE user_id = ?`).get(s.id)
    ]);
    const accuracy = attempts.length ? Math.round((attempts.filter(a => a.correct).length / attempts.length) * 100) : null;
    const practiceAccuracy = practice.questions_answered
      ? Math.round((practice.correct_answers / practice.questions_answered) * 100)
      : null;
    const activityCount = attempts.length + practice.sessions + library.lessons_completed + discovery.attempts;
    return {
      ...s,
      completed_levels: completedLevels,
      total_levels: totalLevels,
      total_points: points ? points.total_points : 0,
      accuracy_percent: accuracy,
      activity_count: activityCount,
      practice_sessions: practice.sessions,
      practice_correct_answers: practice.correct_answers,
      practice_questions_answered: practice.questions_answered,
      practice_accuracy_percent: practiceAccuracy,
      library_lessons_completed: library.lessons_completed,
      discovery_attempts: discovery.attempts,
      discovery_correct_attempts: discovery.correct_attempts
    };
  }));

  const sum = field => rows.reduce((total, row) => total + row[field], 0);
  const practiceQuestions = sum('practice_questions_answered');
  const discoveryAttempts = sum('discovery_attempts');
  const activitySummary = {
    practice_sessions: sum('practice_sessions'),
    practice_correct_answers: sum('practice_correct_answers'),
    practice_questions_answered: practiceQuestions,
    practice_accuracy_percent: practiceQuestions
      ? Math.round((sum('practice_correct_answers') / practiceQuestions) * 100)
      : null,
    library_lessons_completed: sum('library_lessons_completed'),
    discovery_attempts: discoveryAttempts,
    discovery_correct_attempts: sum('discovery_correct_attempts'),
    discovery_accuracy_percent: discoveryAttempts
      ? Math.round((sum('discovery_correct_attempts') / discoveryAttempts) * 100)
      : null,
    total_activities: sum('activity_count')
  };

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

  res.json({
    students: rows,
    group_average_accuracy: groupAverage,
    hardest_topic: hardestTopic,
    activity_summary: activitySummary
  });
}));

router.get('/student/:id', asyncHandler(async (req, res) => {
  const group = await getAllowedGroup(req);
  if (req.user.role === 'teacher' && !group) {
    return res.status(403).json({ error: 'Tu cuenta docente no tiene un grupo asignado. Solicita al administrador que lo configure.' });
  }

  const student = await (req.user.role === 'teacher'
    ? db.prepare("SELECT id, username, full_name, group_name FROM users WHERE id = ? AND role='student' AND group_name = ?").get(req.params.id, group)
    : db.prepare("SELECT id, username, full_name, group_name FROM users WHERE id = ? AND role='student'").get(req.params.id));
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
  const [practiceSummary, librarySummary, discoverySummary, recentActivities] = await Promise.all([
    db.prepare(`SELECT COUNT(*)::int AS sessions,
      COALESCE(SUM(correct_count), 0)::int AS correct_answers,
      COALESCE(SUM(total_questions), 0)::int AS questions_answered
      FROM practice_results WHERE user_id = ?`).get(student.id),
    db.prepare('SELECT COUNT(*)::int AS lessons_completed FROM library_progress WHERE user_id = ?').get(student.id),
    db.prepare(`SELECT COUNT(*)::int AS attempts,
      COUNT(*) FILTER (WHERE correct = 1)::int AS correct_attempts,
      COALESCE(SUM(points_earned), 0)::int AS points_earned
      FROM discovery_attempts WHERE user_id = ?`).get(student.id),
    db.prepare(`
      SELECT * FROM (
        SELECT 'challenge'::text AS activity_type, c.prompt AS title, c.topic AS detail,
          ca.correct AS correct, NULL::int AS correct_count, NULL::int AS total_count,
          ca.attempted_at AS occurred_at
        FROM challenge_attempts ca
        JOIN challenges c ON c.id = ca.challenge_id
        WHERE ca.user_id = ?
        UNION ALL
        SELECT 'practice'::text, l.title, pr.activity_type,
          NULL::int, pr.correct_count, pr.total_questions, pr.completed_at
        FROM practice_results pr
        JOIN levels l ON l.id = pr.level_id
        WHERE pr.user_id = ?
        UNION ALL
        SELECT 'discovery'::text, da.title, da.category,
          att.correct, NULL::int, NULL::int, att.attempted_at
        FROM discovery_attempts att
        JOIN discovery_activities da ON da.id = att.activity_id
        WHERE att.user_id = ?
        UNION ALL
        SELECT 'library'::text, ll.title, ll.category,
          NULL::int, NULL::int, NULL::int, lp.completed_at
        FROM library_progress lp
        LEFT JOIN library_lessons ll ON ll.id = lp.lesson_id
        WHERE lp.user_id = ?
      ) activities
      ORDER BY occurred_at DESC
      LIMIT 20
    `).all(student.id, student.id, student.id, student.id)
  ]);
  const practiceAccuracy = practiceSummary.questions_answered
    ? Math.round((practiceSummary.correct_answers / practiceSummary.questions_answered) * 100)
    : null;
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
    activity_summary: {
      challenge_attempts: attempts.length,
      practice_sessions: practiceSummary.sessions,
      practice_correct_answers: practiceSummary.correct_answers,
      practice_questions_answered: practiceSummary.questions_answered,
      practice_accuracy_percent: practiceAccuracy,
      library_lessons_completed: librarySummary.lessons_completed,
      discovery_attempts: discoverySummary.attempts,
      discovery_correct_attempts: discoverySummary.correct_attempts,
      discovery_points_earned: discoverySummary.points_earned
    },
    report: {
      total_attempts: totalAttempts,
      correct_attempts: correctAttempts,
      accuracy_percent: accuracy,
      hardest_topic: hardestTopic,
      topic_breakdown: topics,
      recent_attempts: attempts.slice(0, 20),
      recent_activities: recentActivities
    }
  });
}));

module.exports = router;