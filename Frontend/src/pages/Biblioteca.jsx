import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';

export default function Biblioteca() {
  const [lessons, setLessons] = useState([]);
  const [category, setCategory] = useState('Todos');
  const [search, setSearch] = useState('');
  const [selectedLesson, setSelectedLesson] = useState(null);
  const [selectedAnswer, setSelectedAnswer] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api.libraryLessons()
      .then(data => {
        if (active) setLessons(data.lessons || []);
      })
      .catch(err => {
        if (active) setError(err.message || 'No se pudieron cargar las lecciones.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const categories = useMemo(() => [
    'Todos',
    ...new Set(lessons.map(lesson => lesson.category).filter(Boolean))
  ], [lessons]);
  const completed = lessons.filter(lesson => lesson.completed);
  const filteredLessons = lessons.filter(lesson => {
    const matchesCategory = category === 'Todos' || lesson.category === category;
    const text = `${lesson.title} ${lesson.description} ${lesson.category}`.toLowerCase();
    return matchesCategory && text.includes(search.toLowerCase());
  });

  function openLesson(lesson) {
    setSelectedLesson(lesson);
    setSelectedAnswer('');
    setResult(null);
    setError('');
  }

  function closeLesson() {
    setSelectedLesson(null);
    setSelectedAnswer('');
    setResult(null);
    setError('');
  }

  async function checkAnswer() {
    if (!selectedAnswer || !selectedLesson) return;
    try {
      const response = await api.attemptLibraryLesson(selectedLesson.id, selectedAnswer);
      setResult({ correct: response.correct, message: response.explanation });
      if (response.correct) {
        setLessons(current => current.map(lesson =>
          lesson.id === selectedLesson.id ? { ...lesson, completed: true } : lesson
        ));
      }
    } catch (err) {
      setError(err.message || 'No se pudo comprobar tu respuesta.');
    }
  }

  if (loading) return <main className="library-page"><p>Cargando lecciones…</p></main>;
  if (error && !selectedLesson) return <main className="library-page"><div className="discovery-error">{error}</div></main>;

  return (
    <main className="library-page">
      {!selectedLesson ? (
        <>
          <section className="library-hero">
            <div className="library-hero-content">
              <span className="library-eyebrow">📚 TU ESPACIO PARA APRENDER</span>
              <h1>¡Bienvenido a la Biblioteca de aprendizaje!</h1>
              <p>Explora nuevos conocimientos, descubre curiosidades y aprende algo diferente cada día.</p>
              <div className="library-hero-stats">
                <div><strong>{lessons.length}</strong><span>Lecciones</span></div>
                <div><strong>{completed.length}</strong><span>Aprendidas</span></div>
              </div>
            </div>
            <div className="library-mascot">
              <img src="/robo-ludex.svg" alt="Ludi, tu compañero de aprendizaje" />
              <div className="library-speech">¡Vamos a descubrir cosas nuevas! ⭐</div>
            </div>
          </section>

          <section className="library-intro">
            <div>
              <span className="library-eyebrow">ZONA DE CONOCIMIENTO</span>
              <h2>¿Qué quieres aprender hoy?</h2>
              <p>Elige un tema y comienza una nueva aventura de aprendizaje.</p>
            </div>
          </section>

          <section className="library-tools">
            <div className="library-search">
              <span>🔎</span>
              <input
                type="text"
                placeholder="Buscar una lección..."
                value={search}
                onChange={event => setSearch(event.target.value)}
                aria-label="Buscar lecciones"
              />
            </div>
            <div className="library-categories">
              {categories.map(item => (
                <button
                  key={item}
                  type="button"
                  className={category === item ? 'active' : ''}
                  onClick={() => setCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </section>

          <section className="library-lessons">
            {filteredLessons.length ? filteredLessons.map(lesson => (
              <article className={`library-card library-${lesson.color}`} key={lesson.id}>
                <div className="library-card-top">
                  <span className="library-card-icon">{lesson.icon}</span>
                  {lesson.completed && <span className="library-completed">✓ Aprendida</span>}
                </div>
                <span className="library-card-category">{lesson.category}</span>
                <h3>{lesson.title}</h3>
                <p>{lesson.description}</p>
                <div className="library-card-info">
                  <span>📘 {lesson.level}</span><span>⏱️ {lesson.time}</span>
                </div>
                <button type="button" className="library-open-button" onClick={() => openLesson(lesson)}>
                  Explorar lección →
                </button>
              </article>
            )) : (
              <div className="library-empty">
                <span>🔍</span><h3>No encontramos esa lección</h3>
                <p>Prueba con otra palabra o selecciona otro tema.</p>
                <button type="button" onClick={() => { setSearch(''); setCategory('Todos'); }}>
                  Ver todas las lecciones
                </button>
              </div>
            )}
          </section>

          <section className="library-tip">
            <span>💡</span>
            <div><strong>Un consejo de Ludi</strong><p>No necesitas aprender todo en un solo día. ¡Cada pequeño descubrimiento te acerca a una nueva meta!</p></div>
          </section>
        </>
      ) : (
        <section className="library-lesson-view">
          <button type="button" className="library-back-button" onClick={closeLesson}>← Volver a la biblioteca</button>
          <div className={`library-lesson-header library-${selectedLesson.color}`}>
            <span>{selectedLesson.icon}</span>
            <div><small>{selectedLesson.category}</small><h1>{selectedLesson.title}</h1><p>{selectedLesson.time} de lectura</p></div>
          </div>
          <article className="library-reading">
            <span className="library-eyebrow">APRENDE ALGO NUEVO</span>
            <h2>¡Comencemos!</h2>
            {selectedLesson.content.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
          </article>
          <article className="library-quiz">
            <span className="library-eyebrow">PON A PRUEBA LO APRENDIDO</span>
            <h2>🧩 ¡Es hora de practicar!</h2>
            <h3>{selectedLesson.question}</h3>
            <div className="library-answers">
              {selectedLesson.answers.map(answer => (
                <button
                  type="button"
                  key={answer}
                  disabled={result !== null}
                  className={selectedAnswer === answer ? 'selected' : ''}
                  onClick={() => setSelectedAnswer(answer)}
                >
                  {answer}
                </button>
              ))}
            </div>
            {!result && (
              <button type="button" className="library-check-button" disabled={!selectedAnswer} onClick={checkAnswer}>
                Comprobar respuesta
              </button>
            )}
            {error && <p role="alert">{error}</p>}
            {result && (
              <div className={`library-feedback ${result.correct ? 'success' : 'error'}`}>
                <strong>{result.correct ? '🎉 ¡Excelente trabajo!' : '💪 ¡Puedes intentarlo de nuevo!'}</strong>
                <p>{result.message}</p>
                {!result.correct && (
                  <button type="button" onClick={() => { setSelectedAnswer(''); setResult(null); }}>
                    Volver a intentar
                  </button>
                )}
              </div>
            )}
          </article>
          <button type="button" className="library-back-button" onClick={closeLesson}>← Regresar a todas las lecciones</button>
        </section>
      )}
    </main>
  );
}
