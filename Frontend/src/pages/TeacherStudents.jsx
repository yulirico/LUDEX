
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';

function pillFor(accuracy) {
  if (accuracy === null || accuracy === undefined) {
    return { text: 'Sin datos', className: 'student-pill neutral' };
  }

  if (accuracy >= 70) {
    return { text: 'Al día', className: 'student-pill good' };
  }

  if (accuracy >= 50) {
    return { text: 'Reforzar', className: 'student-pill warning' };
  }

  return { text: 'Necesita apoyo', className: 'student-pill danger' };
}

function formatDate(date) {
  if (!date) return 'Sin registro';

  return new Date(date).toLocaleDateString('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

export default function TeacherStudents() {
  const [data, setData] = useState(null);
  const [group, setGroup] = useState('');
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadStudents() {
      setLoading(true);
      setError('');
      setDetail(null);

      try {
        // Se carga el listado completo para conservar disponibles todos los grupos.
        const result = await api.teacherSummary(null);
        if (active) setData(result);
      } catch (err) {
        if (active) setError(err.message || 'No fue posible cargar los estudiantes.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadStudents();

    return () => {
      active = false;
    };
  }, [reload]);

  const allStudents = data?.students || [];
  const students = group
    ? allStudents.filter(student => student.group_name === group)
    : allStudents;

  const groups = useMemo(() => {
    return [...new Set(
      allStudents.map(student => student.group_name).filter(Boolean)
    )].sort();
  }, [allStudents]);

  const filteredStudents = useMemo(() => {
    const term = search.trim().toLowerCase();

    return students.filter(student => {
      const name = (student.full_name || '').toLowerCase();
      const username = (student.username || '').toLowerCase();

      return name.includes(term) || username.includes(term);
    });
  }, [students, search]);

  async function openStudent(id) {
    setLoadingDetail(true);
    setError('');

    try {
      const result = await api.teacherStudent(id);
      setDetail(result);
    } catch (err) {
      setError(err.message || 'No fue posible cargar el perfil del estudiante.');
    } finally {
      setLoadingDetail(false);
    }
  }

  const detailAccuracy = detail?.report?.accuracy_percent;
  const detailStatus = pillFor(detailAccuracy);

  return (
    <main className="students-page">
      <section className="students-welcome">
        <div>
          <span className="students-eyebrow">PANEL DEL DOCENTE</span>
          <h1>Mis estudiantes</h1>
          <p>
            Consulta el avance de tus estudiantes y descubre en qué temas
            necesitan más acompañamiento.
          </p>
        </div>

        <img src="/robo-ludex.svg" alt="Ludi, asistente de LUDEX" />
      </section>

      <section className="students-summary">
        <div className="students-summary-card">
          <span>Estudiantes registrados</span>
          <strong>{students.length}</strong>
        </div>

        <div className="students-summary-card">
          <span>Necesitan apoyo</span>
          <strong>
            {students.filter(s =>
              s.accuracy_percent !== null &&
              s.accuracy_percent !== undefined &&
              s.accuracy_percent < 50
            ).length}
          </strong>
        </div>

        <div className="students-summary-card">
          <span>Para reforzar</span>
          <strong>
            {students.filter(s =>
              s.accuracy_percent >= 50 && s.accuracy_percent < 70
            ).length}
          </strong>
        </div>
      </section>

      <section className="students-list-section">
        <div className="students-section-heading">
          <div>
            <h2>Listado de estudiantes</h2>
            <p>Selecciona un estudiante para consultar su ficha individual.</p>
          </div>
        </div>

        <div className="students-filters">
          <input
            type="search"
            placeholder="Buscar por nombre o usuario..."
            value={search}
            onChange={event => setSearch(event.target.value)}
          />

          <select
            value={group}
            onChange={event => setGroup(event.target.value)}
          >
            <option value="">Todos los grupos</option>
            {groups.map(item => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </div>

        {loading && <p className="students-message">Cargando estudiantes...</p>}

        {!loading && error && (
          <div className="students-error">
            {error}
            <button onClick={() => setReload(value => value + 1)}>
              Volver a intentar
            </button>
          </div>
        )}

        {!loading && !error && filteredStudents.length === 0 && (
          <p className="students-message">
            No se encontraron estudiantes con esos criterios.
          </p>
        )}

        {!loading && !error && filteredStudents.length > 0 && (
          <div className="students-table-wrap">
            <table className="students-table">
              <thead>
                <tr>
                  <th>Estudiante</th>
                  <th>Grupo</th>
                  <th>Niveles</th>
                  <th>Puntos</th>
                  <th>Actividades</th>
                  <th>Precisión</th>
                  <th>Estado</th>
                  <th>Perfil</th>
                </tr>
              </thead>

              <tbody>
                {filteredStudents.map(student => {
                  const status = pillFor(student.accuracy_percent);

                  return (
                    <tr key={student.id}>
                      <td>
                        <strong>{student.full_name}</strong>
                        <small>@{student.username}</small>
                      </td>
                      <td>{student.group_name || 'Sin grupo'}</td>
                      <td>
                        {student.completed_levels || 0} / {student.total_levels || 0}
                      </td>
                      <td>{student.total_points || 0}</td>
                      <td>{student.activity_count || 0}</td>
                      <td>
                        {student.accuracy_percent === null ||
                        student.accuracy_percent === undefined
                          ? '—'
                          : `${student.accuracy_percent}%`}
                      </td>
                      <td>
                        <span className={status.className}>{status.text}</span>
                      </td>
                      <td>
                        <button
                          className="students-view-button"
                          onClick={() => openStudent(student.id)}
                        >
                          Ver perfil
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {loadingDetail && (
        <section className="students-detail">
          <p className="students-message">Cargando ficha del estudiante...</p>
        </section>
      )}

      {detail && !loadingDetail && (
        <section className="students-detail" id="student-detail">
          <div className="students-detail-heading">
            <div>
              <span className="students-eyebrow">FICHA INDIVIDUAL</span>
              <h2>{detail.student.full_name}</h2>
              <p>
                Usuario: @{detail.student.username} · Grupo:{' '}
                {detail.student.group_name || 'Sin grupo'}
              </p>
            </div>

            <button
              className="students-close-button"
              onClick={() => setDetail(null)}
            >
              Cerrar ficha
            </button>
          </div>

          <div className="students-detail-stats">
            <div>
              <span>Puntos acumulados</span>
              <strong>{detail.total_points || 0}</strong>
            </div>
            <div>
              <span>Intentos realizados</span>
              <strong>{detail.report?.total_attempts || 0}</strong>
            </div>
            <div>
              <span>Respuestas correctas</span>
              <strong>{detail.report?.correct_attempts || 0}</strong>
            </div>
            <div>
              <span>Precisión</span>
              <strong>
                {detailAccuracy === null || detailAccuracy === undefined
                  ? 'Sin datos'
                  : `${detailAccuracy}%`}
              </strong>
            </div>
          </div>

          <div className="students-detail-stats">
            <div>
              <span>Prácticas completadas</span>
              <strong>{detail.activity_summary?.practice_sessions || 0}</strong>
            </div>
            <div>
              <span>Precisión en práctica</span>
              <strong>
                {detail.activity_summary?.practice_accuracy_percent == null
                  ? 'Sin datos'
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

          <div className="students-detail-columns">
            <article className="students-detail-card">
              <h3>Diagnóstico inicial</h3>
              {detail.diagnostic ? (
                <>
                  <strong>{detail.diagnostic.score_percent}%</strong>
                  <p>Resultado del diagnóstico</p>
                  <small>Fecha: {formatDate(detail.diagnostic.taken_at)}</small>
                </>
              ) : (
                <p>El estudiante todavía no tiene un diagnóstico registrado.</p>
              )}
            </article>

            <article className="students-detail-card">
              <h3>Actividad educativa reciente</h3>
              {detail.report?.recent_activities?.length > 0 ? (
                <div className="students-progress-list">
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
                      <div className="students-progress-row" key={`${activity.activity_type}-${activity.occurred_at}-${index}`}>
                        <span>
                          {typeLabels[activity.activity_type] || activity.activity_type}
                          {' · '}
                          {activity.title || 'Actividad'}
                          {' · '}
                          {formatDate(activity.occurred_at)}
                        </span>
                        <span className={activity.correct === 0 ? 'progress-pending' : 'progress-complete'}>
                          {result}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p>Aún no hay actividad educativa registrada.</p>
              )}
            </article>

            <article className="students-detail-card">
              <h3>Estado de aprendizaje</h3>
              <span className={detailStatus.className}>{detailStatus.text}</span>
              <p>
                Tema que requiere mayor atención:{' '}
                <strong>{detail.report?.hardest_topic?.topic || 'Sin datos'}</strong>
              </p>
            </article>
          </div>

          <article className="students-detail-card">
            <h3>Desempeño por tema</h3>

            {detail.report?.topic_breakdown?.length > 0 ? (
              <div className="students-topic-list">
                {detail.report.topic_breakdown.map((topic, index) => (
                  <div className="students-topic-row" key={`${topic.topic}-${index}`}>
                    <div>
                      <strong>{topic.topic}</strong>
                      <small>
                        {topic.correct_attempts} correctas de {topic.total_attempts} intentos
                      </small>
                    </div>
                    <strong>{topic.accuracy_percent}%</strong>
                  </div>
                ))}
              </div>
            ) : (
              <p>Aún no hay intentos registrados por tema.</p>
            )}
          </article>

          <article className="students-detail-card">
            <h3>Progreso por niveles</h3>

            {detail.progress?.length > 0 ? (
              <div className="students-progress-list">
                {detail.progress.map(item => (
                  <div className="students-progress-row" key={item.id}>
                    <span>{item.title}</span>
                    <span className={item.completed ? 'progress-complete' : 'progress-pending'}>
                      {item.completed ? 'Completado' : 'Pendiente'}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p>El estudiante todavía no tiene niveles registrados.</p>
            )}
          </article>

          <article className="students-detail-card">
            <h3>Logros obtenidos</h3>

            {detail.achievements?.length > 0 ? (
              <div className="students-achievements">
                {detail.achievements.map((achievement, index) => (
                  <span key={`${achievement.name}-${index}`}>
                    {achievement.icon} {achievement.name}
                  </span>
                ))}
              </div>
            ) : (
              <p>Aún no ha obtenido logros.</p>
            )}
          </article>

          <article className="students-detail-card">
            <h3>Intentos recientes</h3>

            {detail.report?.recent_attempts?.length > 0 ? (
              <div className="students-progress-list">
                {detail.report.recent_attempts.map((attempt, index) => (
                  <div className="students-progress-row" key={`${attempt.attempted_at}-${index}`}>
                    <span>
                      {attempt.topic || 'Actividad'} · {formatDate(attempt.attempted_at)}
                    </span>
                    <span className={attempt.correct ? 'progress-complete' : 'progress-pending'}>
                      {attempt.correct ? 'Correcto' : 'Incorrecto'}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p>No hay intentos recientes registrados.</p>
            )}
          </article>

          <button
            className="students-print-button"
            onClick={() => window.print()}
          >
            Imprimir ficha del estudiante
          </button>
        </section>
      )}
    </main>
  );
}
