
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';

const CATEGORIES = [
  {
    id: 'logic',
    icon: '🧠',
    title: 'Mundo de lógica',
    description: 'Resuelve acertijos y entrena tu pensamiento.',
    color: 'discovery-logic',
    message: '¡Tu mente es una gran herramienta para resolver misterios!'
  },
  {
    id: 'math',
    icon: '🔢',
    title: 'Laboratorio matemático',
    description: 'Practica operaciones y supera desafíos matemáticos.',
    color: 'discovery-math',
    message: '¡Cada operación que resuelves te hace más fuerte!'
  },
  {
    id: 'patterns',
    icon: '🔍',
    title: 'Detectives de patrones',
    description: 'Encuentra secuencias y descubre qué sigue.',
    color: 'discovery-patterns',
    message: '¡Observa con atención! Las pistas están frente a ti.'
  }
];

export default function DiscoveryZone() {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedActivity, setSelectedActivity] = useState(null);
  const [selectedAnswer, setSelectedAnswer] = useState(null);

  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const categories = useMemo(() => {
    const categoryIds = [...new Set(activities.map(activity => activity.category))];
    return categoryIds.map(id => CATEGORIES.find(category => category.id === id) || ({
      id,
      icon: '✨',
      title: id.charAt(0).toUpperCase() + id.slice(1),
      description: 'Explora actividades educativas de esta categoría.',
      color: 'discovery-logic',
      message: '¡Explora y aprende con cada desafío!'
    }));
  }, [activities]);

  async function loadActivities() {
    try {
      setError('');
      const data = await api.discoveryActivities();
      setActivities(data.activities || []);
    } catch (err) {
      setError(err.message || 'No se pudieron cargar las actividades.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadActivities();
  }, []);

  function openCategory(category) {
    setSelectedCategory(category);
    setSelectedActivity(null);
    setSelectedAnswer(null);
    setResult(null);
  }

  function openActivity(activity) {
    setSelectedActivity(activity);
    setSelectedAnswer(null);
    setResult(null);
  }

  async function submitAnswer() {
    if (selectedAnswer === null || submitting) return;

    try {
      setSubmitting(true);

      const response = await api.attemptDiscovery(
        selectedActivity.id,
        selectedAnswer
      );

      setResult(response);

      await loadActivities();
    } catch (err) {
      setError(err.message || 'No se pudo enviar tu respuesta.');
    } finally {
      setSubmitting(false);
    }
  }

  const categoryActivities = selectedCategory
    ? activities.filter(
        activity => activity.category === selectedCategory.id
      )
    : [];

  const completedCount = activities.filter(
    activity => activity.completed
  ).length;

  return (
    <main className="page discovery-page">

      <section className="discovery-welcome">
        <div className="discovery-welcome-text">
          <span className="eyebrow">UN LUGAR PARA EXPLORAR</span>

          <h1>¡Bienvenido a la Zona de descubrimiento!</h1>

          <p>
            Aquí encontrarás nuevos desafíos para aprender,
            pensar y divertirte. ¡Cada reto es una nueva aventura!
          </p>

          <p>
            ⭐ Misiones completadas: {completedCount} de {activities.length}
          </p>
        </div>

        <div className="discovery-mascot">
          <div className="discovery-speech">
            ¡Hola! ¿Qué vamos a descubrir hoy?
          </div>

          <img
            src="/robo-ludex.svg"
            alt="Ludi, tu guía de aprendizaje"
          />
        </div>
      </section>

      {loading && (
        <p className="discovery-message">
          Cargando tus misiones... 🚀
        </p>
      )}

      {error && (
        <div className="discovery-error">
          <p>{error}</p>
          <button type="button" onClick={loadActivities}>
            Intentar nuevamente
          </button>
        </div>
      )}

      {!loading && !error && !selectedCategory && (
        <section className="discovery-section">
          <span className="eyebrow">ELIGE TU PRÓXIMA MISIÓN</span>

          <h2>¿Qué quieres explorar hoy?</h2>

          <div className="discovery-grid">
            {categories.map(category => {
              const categoryCount = activities.filter(
                activity => activity.category === category.id
              ).length;

              const categoryCompleted = activities.filter(
                activity =>
                  activity.category === category.id && activity.completed
              ).length;

              return (
                <button
                  type="button"
                  key={category.id}
                  className={`discovery-card ${category.color}`}
                  onClick={() => openCategory(category)}
                >
                  <span className="discovery-icon">{category.icon}</span>

                  <h3>{category.title}</h3>

                  <p>{category.description}</p>

                  <span>
                    {categoryCompleted} de {categoryCount} misiones completadas
                  </span>

                  <span className="discovery-card-action">
                    Explorar misiones →
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {!loading && selectedCategory && !selectedActivity && (
        <section className="discovery-mission">
          <button
            type="button"
            className="discovery-close"
            onClick={() => setSelectedCategory(null)}
            aria-label="Volver a las categorías"
          >
            ✕
          </button>

          <span className="discovery-icon">{selectedCategory.icon}</span>

          <h2>{selectedCategory.title}</h2>

          <p>{selectedCategory.message}</p>

          <h3>Elige una misión:</h3>

          {categoryActivities.length === 0 && (
            <p>Pronto tendremos nuevas misiones en esta categoría.</p>
          )}

          {categoryActivities.map(activity => (
            <button
              type="button"
              key={activity.id}
              className="discovery-activity-button"
              onClick={() => openActivity(activity)}
            >
              <span>{activity.title}</span>

              <span>
                {activity.completed ? '✅ Completada' : `⭐ ${activity.points} puntos`}
              </span>
            </button>
          ))}
        </section>
      )}

      {selectedActivity && (
        <section className="discovery-mission">
          <button
            type="button"
            className="discovery-close"
            onClick={() => {
              setSelectedActivity(null);
              setResult(null);
              setSelectedAnswer(null);
            }}
            aria-label="Volver a las misiones"
          >
            ✕
          </button>

          <span className="eyebrow">TU NUEVO DESAFÍO</span>

          <h2>{selectedActivity.title}</h2>

          {selectedActivity.completed && !result ? (
            <p>¡Ya completaste esta misión! Puedes seguir explorando otras.</p>
          ) : (
            <>
              <h3>{selectedActivity.prompt}</h3>

              <div className="discovery-options">
                {selectedActivity.options.map((option, index) => (
                  <button
                    type="button"
                    key={index}
                    className={
                      selectedAnswer === index
                        ? 'discovery-option selected'
                        : 'discovery-option'
                    }
                    disabled={!!result || submitting}
                    onClick={() => setSelectedAnswer(index)}
                  >
                    {option}
                  </button>
                ))}
              </div>

              {!result && (
                <button
                  type="button"
                  className="discovery-submit"
                  disabled={selectedAnswer === null || submitting}
                  onClick={submitAnswer}
                >
                  {submitting ? 'Comprobando...' : 'Comprobar respuesta'}
                </button>
              )}

              {result && (
                <div className="discovery-result">
                  <h3>
                    {result.correct ? '🎉 ¡Respuesta correcta!' : '💡 ¡Inténtalo de nuevo!'}
                  </h3>

                  <p>{result.explanation}</p>

                  {result.points_earned > 0 && (
                    <p>⭐ ¡Has ganado {result.points_earned} puntos!</p>
                  )}

                  {result.already_rewarded && (
                    <p>Esta misión ya te había dado sus puntos anteriormente.</p>
                  )}

                  {!result.correct && (
                    <button
                      type="button"
                      className="discovery-submit"
                      onClick={() => {
                        setResult(null);
                        setSelectedAnswer(null);
                      }}
                    >
                      Volver a intentarlo
                    </button>
                  )}

                  {result.correct && (
                    <button
                      type="button"
                      className="discovery-submit"
                      onClick={() => {
                        setSelectedActivity(null);
                        setResult(null);
                        setSelectedAnswer(null);
                      }}
                    >
                      Volver a las misiones
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      )}

      <div className="discovery-tip">
        <span>⭐</span>
        <p>
          <b>Consejo de Ludi:</b> No importa cuántas veces lo intentes.
          ¡Lo importante es nunca dejar de aprender!
        </p>
      </div>

    </main>
  );
}

