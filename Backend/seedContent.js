require('dotenv').config();
const db = require('./db');
const educationalContent = require('./data/educational-content.json');
const { validateContent } = require('./services/contentValidation');

function assertValid(type, content) {
  const { id, ...fields } = content;
  const validation = validateContent(type, fields);
  if (validation.error) {
    throw new Error(`Contenido inválido en ${type}: ${validation.error}`);
  }
}

async function seedContent() {
  const inserted = {
    practice_questions: 0,
    discovery_activities: 0,
    library_lessons: 0
  };

  try {
    await db.initialize();
    await db.transaction(async tx => {
      for (const question of educationalContent.practiceQuestions) {
        assertValid('practice_questions', question);
        const result = await tx.prepare(`
          INSERT INTO practice_questions
            (id, level_id, order_index, prompt, options, correct_index, explanation)
          VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT (id) DO NOTHING
        `).run(
          question.id,
          question.level_id,
          question.order_index,
          question.prompt,
          JSON.stringify(question.options),
          question.correct_index,
          question.explanation
        );
        inserted.practice_questions += result.changes;
      }

      for (const activity of educationalContent.discoveryActivities) {
        assertValid('discovery_activities', activity);
        const result = await tx.prepare(`
          INSERT INTO discovery_activities
            (id, category, title, prompt, options, correct_index, explanation, points)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT (id) DO NOTHING
        `).run(
          activity.id,
          activity.category,
          activity.title,
          activity.prompt,
          JSON.stringify(activity.options),
          activity.correct_index,
          activity.explanation,
          activity.points
        );
        inserted.discovery_activities += result.changes;
      }

      for (const lesson of educationalContent.libraryLessons) {
        const content = { ...lesson, correct_answer: lesson.correct };
        delete content.correct;
        assertValid('library_lessons', content);
        const result = await tx.prepare(`
          INSERT INTO library_lessons
            (id, category, icon, title, description, level, time, color, content,
             question, answers, correct_answer, explanation)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT (id) DO NOTHING
        `).run(
          String(lesson.id),
          lesson.category,
          lesson.icon,
          lesson.title,
          lesson.description,
          lesson.level,
          lesson.time,
          lesson.color,
          JSON.stringify(lesson.content),
          lesson.question,
          JSON.stringify(lesson.answers),
          lesson.correct,
          lesson.explanation
        );
        inserted.library_lessons += result.changes;
      }
    });

    console.log('Importación de contenido completada:', inserted);
  } finally {
    await db.close();
  }
}

seedContent().catch(error => {
  console.error('No se pudo importar el contenido educativo:', error);
  process.exitCode = 1;
});
