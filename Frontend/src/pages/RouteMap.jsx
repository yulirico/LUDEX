
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

const STAGE_LABEL = {
  learn: 'Aprende',
  practice: 'Practica',
  challenge: 'Reta tu conocimiento',
  done: 'Completado'
};

const STAGE_PCT = {
  learn: 10,
  practice: 40,
  challenge: 70,
  done: 100
};

const GAME_ICON = {
  chess: '♞',
  domino: '▦',
  math: '➗',
  logic: '🧩',
  statistics: '📊',
  science: '🔬',
  culture: '🌎'
};

const GAME_COLOR = {
  chess: 'chess-world',
  domino: 'domino-world',
  math: 'math-world',
  logic: 'logic-world',
  statistics: 'statistics-world',
  science: 'science-world',
  culture: 'culture-world'
};

export default function RouteMap() {
  const [data, setData] = useState(null);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    api.diagnosticStatus().then(s => {
      if (!s.taken) {
        navigate('/diagnostico');
        return;
      }

      api.route().then(setData);
    });
  }, [navigate]);

  if (!data) {
    return <div className="loading">Cargando tu ruta…</div>;
  }

  const firstName = user?.full_name?.split(' ')[0] || 'explorador';

  return (
    <main className="page adventure-page">

      {/* BIENVENIDA */}
      <section className="adventure-welcome">
        <div className="welcome-copy">
          <span className="eyebrow">
            TU PRÓXIMA MISIÓN COMIENZA AQUÍ
          </span>

          <h1>¡Hola, {firstName}!</h1>

          <p>
            Tu aventura de aprendizaje continúa.
            Elige un mundo y demuestra todo lo que sabes.
          </p>

          <div className="welcome-stats">
            <div className="welcome-stat">
              <span>⭐</span>
              <b>{data.total_points}</b>
              <small>puntos</small>
            </div>

            <div className="welcome-stat">
              <span>🏅</span>
              <b>{data.achievements.length}</b>
              <small>logros</small>
            </div>
          </div>
        </div>

        <div className="welcome-mascot">
          <div className="mascot-speech">
            ¡Vamos a descubrir cosas increíbles!
          </div>

          <img
            src="/robo-ludex.svg"
            alt="Robo, tu guía de aventuras"
          />
        </div>

        <span className="welcome-star star-a">✦</span>
        <span className="welcome-star star-b">★</span>
      </section>

      {/* ENCABEZADO DEL MAPA */}
      <div className="section-heading">
        <div>
          <span className="eyebrow">MAPA DE EXPLORACIÓN</span>
          <h2>Elige tu mundo</h2>
        </div>

        <span className="map-caption">
          Cada reto te acerca a una nueva conquista 🏁
        </span>
      </div>

      {/* MUNDOS */}
      <div className="adventure-worlds">

        {data.games.map(game => (

          <section
            className={`world-panel ${GAME_COLOR[game.id] || ''}`}
            key={game.id}
          >

            <div className="world-heading">
              <div className="world-icon">
                {GAME_ICON[game.id] || '★'}
              </div>

              <div>
                <span className="world-kicker">
                  MUNDO DE AVENTURA
                </span>

                <h3>{game.name}</h3>
              </div>

              <span className="world-decoration">
                {game.id === 'chess' ? '♛' : '⚄'}
              </span>
            </div>

            {/* RECORRIDO DE NIVELES */}
            <div className="world-levels adventure-map">

              <div className="route-track" aria-hidden="true" />

              {game.levels.map((level, index) => {

                const p = level.progress;
                const locked = !p.unlocked;
                const completed = p.completed;
                const pct = STAGE_PCT[p.stage] || 0;

                const status = locked
                  ? 'Por descubrir'
                  : completed
                    ? '¡Conquistado!'
                    : STAGE_LABEL[p.stage];

                const destination =
                  `/nivel/${level.id}/${
                    completed
                      ? 'aprende'
                      : p.stage === 'learn'
                        ? 'aprende'
                        : p.stage === 'practice'
                          ? 'practica'
                          : 'reto'
                  }`;

                const position =
                  index % 2 === 0 ? 'route-left' : 'route-right';

                const state = locked
                  ? 'is-locked'
                  : completed
                    ? 'is-complete'
                    : 'is-active';

                return (

                  <div
                    className={`route-stop ${position} ${state}`}
                    key={level.id}
                  >

                    {/* ESTACIÓN DEL RECORRIDO */}
                    <div className="route-node">
                      {completed
                        ? '★'
                        : locked
                          ? '🔒'
                          : String(index + 1).padStart(2, '0')}
                    </div>

                    {/* TARJETA DE MISIÓN */}
                    <article
                      className={`adventure-level ${locked ? 'is-locked' : ''} ${completed ? 'is-complete' : ''}`}
                    >

                      <div className="level-info">

                        <div className="level-title-row">
                          <h4>{level.title}</h4>

                          <span
                            className={`level-status ${
                              completed
                                ? 'status-done'
                                : locked
                                  ? 'status-locked'
                                  : 'status-active'
                            }`}
                          >
                            {status}
                          </span>
                        </div>

                        <div className="adventure-progress">
                          <span
                            style={{
                              width: `${locked ? 0 : pct}%`
                            }}
                          />
                        </div>

                        <small>
                          {locked
                            ? 'Completa la misión anterior para descubrirlo'
                            : completed
                              ? '¡Excelente trabajo! Puedes volver a practicar.'
                              : `Tu siguiente misión: ${STAGE_LABEL[p.stage] || 'Continúa'}`
                          }
                        </small>

                      </div>

                      <Link
                        className={`level-action ${locked ? 'action-locked' : ''}`}
                        to={locked ? '#' : destination}
                        onClick={e => locked && e.preventDefault()}
                        aria-disabled={locked}
                      >
                        {locked
                          ? 'Bloqueado'
                          : completed
                            ? 'Explorar'
                            : 'Continuar'
                        }

                        <span aria-hidden="true">›</span>
                      </Link>

                    </article>

                  </div>
                );
              })}

            </div>
          </section>
        ))}
      </div>

      {/* CONSEJO DE LUDI */}
      <div className="adventure-tip">
        <span>💡</span>

        <p>
          <b>Consejo de Robo:</b>
          ¡No tengas miedo de equivocarte!
          Cada intento te ayuda a aprender algo nuevo.
        </p>
      </div>

    </main>
  );
}

