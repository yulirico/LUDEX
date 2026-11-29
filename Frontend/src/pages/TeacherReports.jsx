
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';

function getStatus(accuracy) {
  if (accuracy === null || accuracy === undefined) return 'Sin datos';
  if (accuracy >= 70) return 'Al día';
  if (accuracy >= 50) return 'Reforzar';
  return 'Necesita apoyo';
}

export default function TeacherReports() {
  const [data, setData] = useState(null);
  const [group, setGroup] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadReport() {
      setLoading(true);
      setError('');

      try {
        const result = await api.teacherSummary(null);
        if (active) setData(result);
      } catch (err) {
        if (active) setError(err.message || 'No fue posible cargar los informes.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadReport();

    return () => {
      active = false;
    };
  }, [reload]);

  const allStudents = data?.students || [];

  const groups = useMemo(() => {
    return [...new Set(
      allStudents.map(student => student.group_name).filter(Boolean)
    )].sort();
  }, [allStudents]);

  const students = useMemo(() => {
    if (!group) return allStudents;

    return allStudents.filter(student => student.group_name === group);
  }, [allStudents, group]);

  const report = useMemo(() => {
    const withData = students.filter(student =>
      student.accuracy_percent !== null &&
      student.accuracy_percent !== undefined
    );

    const average = withData.length
      ? Math.round(
          withData.reduce((sum, student) => sum + student.accuracy_percent, 0) /
          withData.length
        )
      : null;

    const totalCompleted = students.reduce(
      (sum, student) => sum + (student.completed_levels || 0), 0
    );

    const totalPossible = students.reduce(
      (sum, student) => sum + (student.total_levels || 0), 0
    );

    const completion = totalPossible
      ? Math.round((totalCompleted / totalPossible) * 100)
      : 0;

    const support = students.filter(student =>
      student.accuracy_percent !== null &&
      student.accuracy_percent !== undefined &&
      student.accuracy_percent < 50
    );

    const reinforce = students.filter(student =>
      student.accuracy_percent >= 50 &&
      student.accuracy_percent < 70
    );

    const onTrack = students.filter(student =>
      student.accuracy_percent >= 70
    );

    const noData = students.filter(student =>
      student.accuracy_percent === null ||
      student.accuracy_percent === undefined
    );

    const topStudents = [...withData]
      .sort((a, b) => b.accuracy_percent - a.accuracy_percent)
      .slice(0, 5);

    const supportStudents = [...support]
      .sort((a, b) => a.accuracy_percent - b.accuracy_percent);

    return {
      total: students.length,
      withData: withData.length,
      average,
      totalCompleted,
      completion,
      support,
      reinforce,
      onTrack,
      noData,
      topStudents,
      supportStudents
    };
  }, [students]);

  if (loading) {
    return (
      <main className="reports-page">
        <p className="reports-message">Preparando los informes...</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="reports-page">
        <div className="reports-error">
          <h2>No pudimos cargar los informes</h2>
          <p>{error}</p>
          <button onClick={() => setReload(value => value + 1)}>
            Volver a intentar
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="reports-page">
      <section className="reports-welcome">
        <div>
          <span className="reports-eyebrow">PANEL DEL DOCENTE</span>
          <h1>Informes y estadísticas</h1>
          <p>
            Analiza el avance del grupo, identifica fortalezas y encuentra
            oportunidades para acompañar el aprendizaje.
          </p>
        </div>

        <img src="/robo-ludex.svg" alt="Ludi, asistente de LUDEX" />
      </section>

      <section className="reports-toolbar">
        <div>
          <label htmlFor="reports-group">Consultar grupo</label>
          <select
            id="reports-group"
            value={group}
            onChange={event => setGroup(event.target.value)}
          >
            <option value="">Todos los grupos</option>
            {groups.map(item => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </div>

        <button onClick={() => window.print()}>
          Imprimir informe
        </button>
      </section>

      {students.length === 0 ? (
        <section className="reports-empty">
          No hay estudiantes registrados para este grupo.
        </section>
      ) : (
        <>
          <section className="reports-stats">
            <article className="reports-stat-card">
              <span>Estudiantes</span>
              <strong>{report.total}</strong>
              <small>En el grupo seleccionado</small>
            </article>

            <article className="reports-stat-card">
              <span>Promedio de aciertos</span>
              <strong>
                {report.average === null ? '—' : `${report.average}%`}
              </strong>
              <small>{report.withData} con intentos registrados</small>
            </article>

            <article className="reports-stat-card">
              <span>Niveles completados</span>
              <strong>{report.totalCompleted}</strong>
              <small>{report.completion}% del total posible</small>
            </article>

            <article className="reports-stat-card">
              <span>Estudiantes al día</span>
              <strong>{report.onTrack.length}</strong>
              <small>Precisión igual o superior al 70%</small>
            </article>
          </section>

          <section className="reports-content-grid">
            <article className="reports-card">
              <h2>Distribución del rendimiento</h2>
              <p className="reports-description">
                Clasificación según la precisión de los intentos registrados.
              </p>

              {[
                { label: 'Al día', value: report.onTrack.length, color: 'green' },
                { label: 'Necesitan refuerzo', value: report.reinforce.length, color: 'yellow' },
                { label: 'Necesitan apoyo', value: report.support.length, color: 'red' },
                { label: 'Sin datos', value: report.noData.length, color: 'gray' }
              ].map(item => {
                const percentage = report.total
                  ? Math.round((item.value / report.total) * 100)
                  : 0;

                return (
                  <div className="reports-bar-item" key={item.label}>
                    <div className="reports-bar-heading">
                      <span>{item.label}</span>
                      <strong>{item.value} ({percentage}%)</strong>
                    </div>

                    <div className="reports-bar-track">
                      <div
                        className={`reports-bar-fill ${item.color}`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </article>

            <article className="reports-card">
              <h2>Resumen del grupo</h2>
              <div className="reports-summary-line">
                <span>Estudiantes con intentos</span>
                <strong>{report.withData}</strong>
              </div>
              <div className="reports-summary-line">
                <span>Estudiantes sin intentos</span>
                <strong>{report.noData.length}</strong>
              </div>
              <div className="reports-summary-line">
                <span>Requieren refuerzo</span>
                <strong>{report.reinforce.length}</strong>
              </div>
              <div className="reports-summary-line">
                <span>Requieren acompañamiento</span>
                <strong>{report.support.length}</strong>
              </div>
              <div className="reports-hardest-topic">
                <span>Tema más difícil identificado</span>
                <strong>{data?.hardest_topic || 'Sin datos suficientes'}</strong>
              </div>
            </article>
          </section>

          <section className="reports-card reports-ranking">
            <h2>Estudiantes con mejor rendimiento</h2>
            <p className="reports-description">
              Los cinco resultados más altos según la precisión registrada.
            </p>

            {report.topStudents.length ? (
              <div className="reports-table-wrap">
                <table className="reports-table">
                  <thead>
                    <tr>
                      <th>Estudiante</th>
                      <th>Grupo</th>
                      <th>Precisión</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.topStudents.map(student => (
                      <tr key={student.id}>
                        <td>{student.full_name}</td>
                        <td>{student.group_name || 'Sin grupo'}</td>
                        <td><strong>{student.accuracy_percent}%</strong></td>
                        <td>
                          <span className="reports-status good">
                            {getStatus(student.accuracy_percent)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="reports-message">
                Todavía no hay resultados para elaborar este listado.
              </p>
            )}
          </section>

          <section className="reports-card reports-support">
            <h2>Estudiantes que necesitan acompañamiento</h2>
            <p className="reports-description">
              Estos estudiantes presentan una precisión inferior al 50%.
              Se recomienda revisar sus dificultades y reforzar los temas.
            </p>

            {report.supportStudents.length ? (
              <div className="reports-table-wrap">
                <table className="reports-table">
                  <thead>
                    <tr>
                      <th>Estudiante</th>
                      <th>Grupo</th>
                      <th>Precisión</th>
                      <th>Recomendación</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.supportStudents.map(student => (
                      <tr key={student.id}>
                        <td>{student.full_name}</td>
                        <td>{student.group_name || 'Sin grupo'}</td>
                        <td><strong>{student.accuracy_percent}%</strong></td>
                        <td>
                          <span className="reports-status warning">
                            Reforzar contenidos
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="reports-message">
                No hay estudiantes en esta categoría. ¡Buen trabajo!
              </p>
            )}
          </section>

          <p className="reports-note">
            Los porcentajes se calculan con los intentos registrados en LUDEX.
            Los estudiantes sin intentos aparecen como “Sin datos” y no se
            incluyen en el promedio de aciertos.
          </p>
        </>
      )}
    </main>
  );
}
