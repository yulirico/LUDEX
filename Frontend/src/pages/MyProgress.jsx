
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

const GAME_ICONS = {
  chess: '♞',
  domino: '▦'
};

export default function MyProgress() {
  const [data, setData] = useState(null);

  useEffect(() => {
    api.route().then(setData);
  }, []);

  if (!data) {
    return <div className="loading">Preparando tus conquistas…</div>;
  }

  const totalLevels = data.games.reduce(
    (total, game) => total + game.levels.length, 0
  );

  const completedLevels = data.games.reduce(
    (total, game) =>
      total + game.levels.filter(level => level.progress.completed).length,
    0
  );

  const percentage = totalLevels > 0
    ? Math.round((completedLevels / totalLevels) * 100)
    : 0;

  return (
    <main className="page achievements-page">

      {/* BIENVENIDA */}
      <section className="achievements-hero">
        <div className="achievements-hero-copy">
          <span className="eyebrow">TU COLECCIÓN DE CONQUISTAS</span>

          <h1>¡Mira todo lo que has logrado!</h1>

          <p>
            Cada estrella representa tu esfuerzo.
            Sigue aprendiendo y consigue nuevas conquistas.
          </p>

          <div className="achievement-hero-points">
            <span>⭐</span>
            <div>
              <strong>{data.total_points}</strong>
              <small>puntos acumulados</small>
            </div>
          </div>
        </div>

        <div className="achievements-hero-mascot">
          <div className="achievement-speech">
            ¡Estoy muy orgulloso de ti!
          </div>

          <img
            src="/robo-ludex.svg"
            alt="Ludi celebrando tus logros"
          />
        </div>

        <span className="achievement-decoration decoration-one">✦</span>
        <span className="achievement-decoration decoration-two">★</span>
      </section>

      {/* RESUMEN */}
      <section className="achievement-summary">

        <article className="summary-card summary-points">
          <div className="summary-icon">⭐</div>
          <div>
            <small>Mis puntos</small>
            <strong>{data.total_points}</strong>
            <span>¡Sigue acumulando!</span>
          </div>
        </article>

        <article className="summary-card summary-levels">
          <div className="summary-icon">🏁</div>
          <div>
            <small>Niveles conquistados</small>
            <strong>{completedLevels} / {totalLevels}</strong>
            <span>¡Cada paso cuenta!</span>
          </div>
        </article>

        <article className="summary-card summary-badges">
          <div className="summary-icon">🏅</div>
          <div>
            <small>Mis medallas</small>
            <strong>{data.achievements.length}</strong>
            <span>Conquistas obtenidas</span>
          </div>
        </article>

      </section>

      {/* PROGRESO GENERAL */}
      <section className="achievement-progress-panel">
        <div className="achievement-section-title">
          <div>
            <span className="eyebrow">MI CAMINO</span>
            <h2>¡Así va mi aventura!</h2>
          </div>

          <strong className="progress-percentage">
            {percentage}%
          </strong>
        </div>

        <div className="achievement-main-bar">
          <span style={{ width: `${percentage}%` }} />
        </div>

        <p>
          Has completado {completedLevels} de {totalLevels} niveles.
          ¡Sigue avanzando, explorador!
        </p>
      </section>

      {/* COLECCIÓN DE MEDALLAS */}
      <section className="achievement-collection">

        <div className="achievement-section-title">
          <div>
            <span className="eyebrow">MIS RECOMPENSAS</span>
            <h2>Mi colección de medallas 🏆</h2>
          </div>
        </div>

        {data.achievements.length === 0 ? (

          <div className="achievement-empty">
            <div className="empty-trophy">🏆</div>

            <h3>¡Tu primera medalla te espera!</h3>

            <p>
              Completa tus primeras misiones para comenzar
              a llenar tu colección de conquistas.
            </p>

            <Link to="/" className="achievement-explore-button">
              Ir a mi aventura →
            </Link>
          </div>

        ) : (

          <div className="achievement-grid">

            {data.achievements.map((achievement, index) => (

              <article
                className={`achievement-medal medal-color-${index % 4}`}
                key={achievement.id}
              >
                <div className="medal-decoration">✦</div>

                <div className="medal-icon">
                  {achievement.icon || '🏅'}
                </div>

                <span className="medal-earned">
                  <span>✓</span> Conseguida
                </span>

                <h3>{achievement.name}</h3>

                <small>¡Una conquista para recordar!</small>
              </article>

            ))}

          </div>

        )}
      </section>

      {/* PROGRESO POR MUNDO */}
      <section className="achievement-world-section">

        <div className="achievement-section-title">
          <div>
            <span className="eyebrow">MIS MUNDOS</span>
            <h2>Mis aventuras por juego</h2>
          </div>
        </div>

        <div className="achievement-world-grid">

          {data.games.map(game => {

            const done = game.levels.filter(
              level => level.progress.completed
            ).length;

            const total = game.levels.length;

            const gamePercentage = total > 0
              ? Math.round((done / total) * 100)
              : 0;

            return (

              <article
                className={`achievement-world-card ${
                  game.id === 'chess' ? 'world-chess-card' : 'world-domino-card'
                }`}
                key={game.id}
              >

                <div className="achievement-world-heading">
                  <div className="achievement-world-icon">
                    {GAME_ICONS[game.id] || '★'}
                  </div>

                  <div>
                    <small>MI MUNDO</small>
                    <h3>{game.name}</h3>
                  </div>

                  <strong>{done}/{total}</strong>
                </div>

                <div className="achievement-world-bar">
                  <span style={{ width: `${gamePercentage}%` }} />
                </div>

                <div className="achievement-level-list">

                  {game.levels.map((level, index) => {

                    const progress = level.progress;

                    const status = !progress.unlocked
                      ? 'Bloqueado'
                      : progress.completed
                        ? 'Completado'
                        : 'En curso';

                    const classStatus = !progress.unlocked
                      ? 'level-locked'
                      : progress.completed
                        ? 'level-done'
                        : 'level-in-progress';

                    return (

                      <div
                        className={`achievement-level-item ${classStatus}`}
                        key={level.id}
                      >

                        <span className="achievement-level-icon">
                          {!progress.unlocked
                            ? '🔒'
                            : progress.completed
                              ? '★'
                              : String(index + 1).padStart(2, '0')
                          }
                        </span>

                        <div className="achievement-level-name">
                          <strong>{level.title}</strong>
                          <small>{status}</small>
                        </div>

                        {progress.completed && (
                          <span className="achievement-level-star">
                            ✨
                          </span>
                        )}

                      </div>

                    );
                  })}

                </div>

              </article>
            );
          })}

        </div>
      </section>

      <div className="achievement-final-message">
        <span>🚀</span>
        <p>
          <strong>¡Tu aventura continúa!</strong>
          Cada nivel que completas demuestra todo lo que eres capaz de aprender.
        </p>
      </div>

    </main>
  );
}
