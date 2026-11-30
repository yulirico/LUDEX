async function awardPoints(tx, userId, sourceType, sourceId, points) {
  const reward = await tx.prepare(`
    INSERT INTO student_point_rewards (user_id, source_type, source_id, points)
    VALUES (?, ?, ?, ?)
    ON CONFLICT (user_id, source_type, source_id) DO NOTHING
  `).run(userId, sourceType, sourceId, points);

  if (!reward.changes) return false;

  await tx.prepare(`
    INSERT INTO student_points (user_id, total_points)
    VALUES (?, ?)
    ON CONFLICT (user_id) DO UPDATE
    SET total_points = student_points.total_points + EXCLUDED.total_points
  `).run(userId, points);
  return true;
}

module.exports = { awardPoints };
