
import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { api } from '../api';

function pillFor(accuracy) {
  if (accuracy === null) {
    return <span className="teacher-pill neutral">Sin datos</span>;
  }

  if (accuracy >= 70) {
    return <span className="teacher-pill success">Al día</span>;
  }

  if (accuracy >= 50) {
    return <span className="teacher-pill warning">Reforzar</span>;
  }

  return <span className="teacher-pill danger">Necesita apoyo</span>;
}

export default function TeacherDashboard() {
  const [data, setData] = useState(null);
  const [detail, setDetail] = useState(null);
  const [group, setGroup] = useState('');
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setData(null);
    setDetail(null);
    setError('');

    api.teacherSummary(group || null)
      .then(result => {
        if (active) setData(result);
      })
      .catch(() => {
        if (active) setError('No fue posible cargar el resumen del grupo.');
      });

    return () => {
      active = false;
    };
  }, [group, reload]);

  async function openDetail(id) {
    setLoadingDetail(true);
    setError('');

    try {
      const d = await api.teacherStudent(id);
      setDetail(d);
    } catch (err) {
      setError('No fue posible cargar el informe del estudiante.');
    } finally {
      setLoadingDetail(false);
    }
  }

  if (!data && !error) {
    return <div className="loading">Cargando espacio docente…</div>;
  }

  if (error && !data) {
    return (
      <main className="page teacher-page">
        <div className="teacher-error">{error}</div>
        <button className="btn" onClick={() => setReload(value => value + 1)}>
          Volver a intentar
        </button>
      </main>
    );
  }

  const students = data.students || [];

  const studentsWithData = students.filter(
    student => student.activity_count > 0
  );

  const studentsNeedingSupport = students.filter(
    student => student.accuracy_percent !== null &&
    student.accuracy_percent < 50
  );

  const studentsToReinforce = students.filter(
    student => student.accuracy_percent !== null &&
    student.accuracy_percent >= 50 &&
    student.accuracy_percent < 70
  );

  const completedLevels = students.reduce(
    (total, student) => total + student.completed_levels, 0
  );
  const activityCount = students.reduce(
    (total, student) => total + (student.activity_count || 0), 0
  );
  const activitySummary = data.activity_summary || {};

  return (
    <main className="page teacher-page">

      {/* Bienvenida */}
      <section className="teacher-welcome">
        <div className="teacher-welcome-copy">
          <span className="teacher-eyebrow">
            ESPACIO DOCENTE · LUDEX
          </span>

          <h1>¡Bienvenido a tu espacio de aprendizaje!</h1>

          <p>
            Acompaña el progreso de tus estudiantes, identifica sus
            dificultades y descubre cómo avanzan en sus aventuras.
          </p>

          <div className="teacher-welcome-links">
            <NavLink to="/docente/estudiantes" className="teacher-primary-btn">
              Ver mis estudiantes →
            </NavLink>

            <NavLink to="/docente/informes" className="teacher-secondary-btn">
              Consultar informes
            </NavLink>
          </div>
        </div>

        <div className="teacher-welcome-mascot">
          <img src="/robo-ludex.svg" alt="Robot Ludi de LUDEX" />
          <span>¡Vamos a aprender juntos!</span>
        </div>
      </section>

      {/* Título y filtro */}
      <section className="teacher-section-heading">
        <div>
          <span className="teacher-eyebrow">VISTA GENERAL</span>
          <h2>Resumen de tu grupo</h2>
          <p>Consulta los indicadores principales del aprendizaje.</p>
        </div>

        <div className="teacher-filter">
          <label htmlFor="teacher-group">Grupo</label>

          <select
            id="teacher-group"
            value={group}
            onChange={e => {
              setDetail(null);
              setGroup(e.target.value);
            }}
          >
            <option value="">Todos los grupos</option>

            {[...new Set(
              students.map(s => s.group_name).filter(Boolean)
            )].sort().map(name => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Indicadores */}
      <section className="teacher-stats">

        <article className="teacher-stat-card blue">
          <div className="teacher-stat-icon">👩‍🎓</div>
          <div>
            <span>Estudiantes</span>
            <strong>{students.length}</strong>
            <small>En este grupo</small>
          </div>
        </article>

        <article className="teacher-stat-card green">
          <div className="teacher-stat-icon">🎯</div>
          <div>
            <span>Promedio de aciertos</span>
            <strong>
              {data.group_average_accuracy === null
                ? '—'
                : `${data.group_average_accuracy}%`}
            </strong>
            <small>Rendimiento general</small>
          </div>
        </article>

        <article className="teacher-stat-card yellow">
          <div className="teacher-stat-icon">📚</div>
          <div>
            <span>Niveles completados</span>
            <strong>{completedLevels}</strong>
            <small>Entre todos los estudiantes</small>
          </div>
        </article>

        <article className="teacher-stat-card purple">
          <div className="teacher-stat-icon">📝</div>
          <div>
            <span>Estudiantes con actividad</span>
            <strong>{studentsWithData.length}</strong>
            <small>Con actividad educativa registrada</small>
          </div>
        </article>

      </section>

      {/* Seguimiento */}
      <section className="teacher-followup">
        <div className="teacher-followup-heading">
          <div>
            <span className="teacher-eyebrow">ACOMPAÑAMIENTO</span>
            <h2>¿Cómo va el grupo?</h2>
          </div>
          <span className="teacher-followup-icon">💡</span>
        </div>

        <div className="teacher-followup-grid">
          <div className="teacher-followup-item">
            <strong>{studentsNeedingSupport.length}</strong>
            <span>Necesitan apoyo</span>
            <small>Menos del 50% de aciertos</small>
          </div>

          <div className="teacher-followup-item">
            <strong>{studentsToReinforce.length}</strong>
            <span>Necesitan reforzar</span>
            <small>Entre 50% y 69% de aciertos</small>
          </div>

          <div className="teacher-followup-item">
            <strong>{students.length - studentsWithData.length}</strong>
            <span>Sin actividad registrada</span>
            <small>Aún no registran actividades educativas</small>
          </div>

          <div className="teacher-followup-item">
            <strong>{activityCount}</strong>
            <span>Actividades registradas</span>
            <small>Retos, prácticas, biblioteca y descubrimiento</small>
          </div>

          <div className="teacher-followup-item">
            <strong>{activitySummary.practice_sessions || 0}</strong>
            <span>Prácticas completadas</span>
            <small>
              Precisión:{' '}
              {activitySummary.practice_accuracy_percent == null
                ? 'sin datos'
                : `${activitySummary.practice_accuracy_percent}%`}
            </small>
          </div>

          <div className="teacher-followup-item">
            <strong>{activitySummary.library_lessons_completed || 0}</strong>
            <span>Lecciones de biblioteca</span>
            <small>Completadas por el grupo</small>
          </div>

          <div className="teacher-followup-item">
            <strong>
              {activitySummary.discovery_correct_attempts || 0}
              {' / '}
              {activitySummary.discovery_attempts || 0}
            </strong>
            <span>Descubrimiento</span>
            <small>
              Precisión:{' '}
              {activitySummary.discovery_accuracy_percent == null
                ? 'sin datos'
                : `${activitySummary.discovery_accuracy_percent}%`}
            </small>
          </div>
        </div>

        {data.hardest_topic && (
          <div className="teacher-hardest-topic">
            <span>📌 Tema que presenta mayor dificultad:</span>
            <strong>{data.hardest_topic}</strong>
          </div>
        )}
      </section>

      {/* Tabla de estudiantes */}
      <section className="teacher-students-preview">
        <div className="teacher-section-heading">
          <div>
            <span className="teacher-eyebrow">SEGUIMIENTO INDIVIDUAL</span>
            <h2>Estudiantes del grupo</h2>
            <p>Selecciona un estudiante para consultar su informe.</p>
          </div>

          <NavLink
            to="/docente/estudiantes"
            className="teacher-text-link"
          >
            Ver todos →
          </NavLink>
        </div>

        <div className="teacher-table-wrapper">
          <table className="teacher-table">
            <thead>
              <tr>
                <th>Estudiante</th>
                <th>Niveles</th>
                <th>Puntos</th>
                <th>Actividades</th>
                <th>Aciertos</th>
                <th>Estado</th>
              </tr>
            </thead>

            <tbody>
              {students.slice(0, 5).map(student => (
                <tr
                  key={student.id}
                  onClick={() => openDetail(student.id)}
                >
                  <td>
                    <strong>{student.full_name}</strong>
                    <small>{student.group_name || 'Sin grupo'}</small>
                  </td>

                  <td>
                    {student.completed_levels} / {student.total_levels}
                  </td>

                  <td>{student.total_points}</td>

                  <td>{student.activity_count || 0}</td>

                  <td>
                    {student.accuracy_percent === null
                      ? '—'
                      : `${student.accuracy_percent}%`}
                  </td>

                  <td>{pillFor(student.accuracy_percent)}</td>
                </tr>
              ))}

              {students.length === 0 && (
                <tr>
                  <td colSpan="6">
                    No hay estudiantes registrados en este grupo.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {students.length > 5 && (
          <div className="teacher-table-footer">
            Mostrando 5 de {students.length} estudiantes.
            <NavLink to="/docente/estudiantes">
              Consultar listado completo
            </NavLink>
          </div>
        )}
      </section>

      {/* Informe individual */}
      {loadingDetail && (
        <div className="teacher-loading-detail">
          Cargando informe del estudiante…
        </div>
      )}

      {detail && (
        <section className="teacher-detail">
          <div className="teacher-detail-heading">
            <div>
              <span className="teacher-eyebrow">INFORME INDIVIDUAL</span>
              <h2>{detail.student.full_name}</h2>
              <p>{detail.student.group_name || 'Sin grupo asignado'}</p>
            </div>

            <button
              className="teacher-close-btn"
              onClick={() => setDetail(null)}
            >
              Cerrar ✕
            </button>
          </div>

          <div className="teacher-detail-stats">
            <div>
              <span>Puntos totales</span>
              <strong>{detail.total_points}</strong>
            </div>

            <div>
              <span>Intentos totales</span>
              <strong>{detail.report.total_attempts}</strong>
            </div>

            <div>
              <span>Respuestas correctas</span>
              <strong>{detail.report.correct_attempts}</strong>
            </div>

            <div>
              <span>Precisión</span>
              <strong>
                {detail.report.accuracy_percent === null
                  ? '—'
                  : `${detail.report.accuracy_percent}%`}
              </strong>
            </div>
          </div>

          <div className="teacher-detail-stats">
            <div>
              <span>Prácticas completadas</span>
              <strong>{detail.activity_summary?.practice_sessions || 0}</strong>
            </div>

            <div>
              <span>Precisión de práctica</span>
              <strong>
                {detail.activity_summary?.practice_accuracy_percent == null
                  ? '—'
                  : `${detail.activity_summary.practice_accuracy_percent}%`}
              </strong>
            </div>

            <div>
              <span>Lecciones de biblioteca</span>
              <strong>{detail.activity_summary?.library_lessons_completed || 0}</strong>
            </div>

            <div>
              <span>Descubrimiento</span>
              <strong>
                {detail.activity_summary?.discovery_correct_attempts || 0}
                {' / '}
                {detail.activity_summary?.discovery_attempts || 0}
              </strong>
            </div>
          </div>

          {detail.diagnostic && (
            <p className="teacher-diagnostic">
              Diagnóstico inicial:
              <strong>{detail.diagnostic.score_percent}%</strong>
            </p>
          )}

          {detail.report.hardest_topic && (
            <p className="teacher-diagnostic">
              Tema que requiere apoyo:
              <strong>{detail.report.hardest_topic.topic}</strong>
              ({detail.report.hardest_topic.accuracy_percent}% de aciertos)
            </p>
          )}

          <h3>Desempeño por tema</h3>

          <div className="teacher-topic-list">
            {detail.report.topic_breakdown.map(topic => (
              <div className="teacher-topic-row" key={topic.topic}>
                <span>{topic.topic}</span>
                <div className="teacher-topic-bar">
                  <i style={{ width: `${topic.accuracy_percent}%` }} />
                </div>
                <strong>{topic.accuracy_percent}%</strong>
              </div>
            ))}
          </div>

          <h3>Últimos intentos</h3>

          <div className="teacher-table-wrapper">
            <table className="teacher-table">
              <thead>
                <tr>
                  <th>Tema</th>
                  <th>Resultado</th>
                  <th>Fecha</th>
                </tr>
              </thead>

              <tbody>
                {detail.report.recent_attempts.map((attempt, index) => (
                  <tr key={`${attempt.topic}-${attempt.attempted_at}-${index}`}>
                    <td>{attempt.topic}</td>
                    <td>
                      {attempt.correct ? 'Correcto' : 'Revisar'}
                    </td>
                    <td>
                      {new Date(attempt.attempted_at).toLocaleString('es-ES')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3>Actividad educativa reciente</h3>

          <div className="teacher-table-wrapper">
            <table className="teacher-table">
              <thead>
                <tr>
                  <th>Tipo</th>
                  <th>Actividad</th>
                  <th>Resultado</th>
                  <th>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {detail.report.recent_activities.map((activity, index) => {
                  const typeLabels = {
                    challenge: 'Reto',
                    practice: 'Práctica',
                    discovery: 'Descubrimiento',
                    library: 'Biblioteca'
                  };
                  const result = activity.correct == null
                    ? activity.activity_type === 'practice' && activity.total_count > 0
                      ? `${activity.correct_count} de ${activity.total_count} correctas`
                      : 'Completada'
                    : activity.correct
                      ? 'Correcto'
                      : 'Revisar';
                  return (
                    <tr key={`${activity.activity_type}-${activity.occurred_at}-${index}`}>
                      <td>{typeLabels[activity.activity_type] || activity.activity_type}</td>
                      <td>{activity.title || 'Actividad'}</td>
                      <td>{result}</td>
                      <td>{new Date(activity.occurred_at).toLocaleString('es-ES')}</td>
                    </tr>
                  );
                })}
                {detail.report.recent_activities.length === 0 && (
                  <tr><td colSpan="4">No hay actividad registrada.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <h3>Progreso por nivel</h3>

          <div className="teacher-table-wrapper">
            <table className="teacher-table">
              <thead>
                <tr>
                  <th>Nivel</th>
                  <th>Etapa</th>
                  <th>Completado</th>
                </tr>
              </thead>

              <tbody>
                {detail.progress.map(progress => (
                  <tr key={progress.level_id}>
                    <td>{progress.title}</td>
                    <td>{progress.stage}</td>
                    <td>{progress.completed ? 'Sí' : 'No'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {detail.achievements.length > 0 && (
            <div className="teacher-achievements">
              <h3>🏆 Logros obtenidos</h3>
              <div>
                {detail.achievements.map((achievement, index) => (
                  <span key={`${achievement.name}-${index}`}>
                    {achievement.icon} {achievement.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          <button
            className="teacher-primary-btn"
            onClick={() => window.print()}
          >
            🖨️ Imprimir informe
          </button>
        </section>
      )}

      {error && (
        <div className="teacher-error">{error}</div>
      )}

    </main>
  );
}

