import { useEffect, useState } from 'react';
import { api } from '../api';

const lessons = [
  {
    id: 1,
    category: 'Matemáticas',
    icon: '🔢',
    title: 'El mundo de los números',
    description: 'Descubre trucos para calcular y resolver operaciones.',
    level: 'Principiante',
    time: '5 minutos',
    color: 'math',
    content: [
      'Los números están presentes en casi todo lo que hacemos: contar objetos, medir distancias, calcular precios y mucho más.',
      'Una forma sencilla de multiplicar por 5 es multiplicar primero por 10 y después dividir el resultado entre 2.',
      'Ejemplo: 24 × 5 = 240 ÷ 2 = 120.'
    ],
    question: '¿Cuánto es 36 × 5?',
    answers: ['160', '180', '200'],
    correct: '180',
    explanation: '¡Muy bien! 36 × 10 = 360 y 360 ÷ 2 = 180.'
  },
  {
    id: 2,
    category: 'Lógica',
    icon: '🧠',
    title: 'Entrena tu pensamiento',
    description: 'Aprende a encontrar patrones y resolver acertijos.',
    level: 'Principiante',
    time: '4 minutos',
    color: 'logic',
    content: [
      'El pensamiento lógico nos ayuda a analizar situaciones y encontrar soluciones mediante pistas y razonamiento.',
      'Una estrategia útil es observar qué cambia y qué se mantiene en una secuencia.',
      'Por ejemplo, en la secuencia 2, 4, 6, 8, cada número aumenta de dos en dos.'
    ],
    question: '¿Qué número continúa la secuencia: 3, 6, 9, 12, ...?',
    answers: ['14', '15', '18'],
    correct: '15',
    explanation: '¡Correcto! La secuencia aumenta de tres en tres.'
  },
  {
    id: 3,
    category: 'Ajedrez',
    icon: '♟️',
    title: 'Primeros pasos en ajedrez',
    description: 'Conoce las piezas y aprende cómo se mueven.',
    level: 'Principiante',
    time: '6 minutos',
    color: 'chess',
    content: [
      'El ajedrez es un juego de estrategia en el que dos jugadores intentan proteger a su rey y dar jaque mate al rey contrario.',
      'Cada pieza tiene un movimiento especial. La torre se mueve en línea recta por filas y columnas.',
      'El alfil se mueve en diagonal, mientras que el caballo tiene un movimiento en forma de L.'
    ],
    question: '¿Qué pieza se mueve en forma de L?',
    answers: ['La torre', 'El caballo', 'El alfil'],
    correct: 'El caballo',
    explanation: '¡Excelente! El caballo es la pieza que se mueve en forma de L.'
  },
  {
    id: 4,
    category: 'Dominó',
    icon: '🎲',
    title: 'Descubre los secretos del dominó',
    description: 'Aprende a observar fichas, números y posibilidades.',
    level: 'Principiante',
    time: '5 minutos',
    color: 'domino',
    content: [
      'El dominó es un juego de estrategia y observación que utiliza fichas divididas en dos partes.',
      'Cada parte contiene una cantidad de puntos. Para colocar una ficha, normalmente debes hacer coincidir uno de sus extremos con el número que está en la mesa.',
      'Observar las fichas disponibles te ayuda a tomar mejores decisiones.'
    ],
    question: 'Si en la mesa hay un extremo con 4 puntos, ¿qué ficha puedes colocar allí?',
    answers: ['2-3', '4-6', '1-2'],
    correct: '4-6',
    explanation: '¡Así es! La ficha 4-6 tiene un extremo con cuatro puntos.'
  },
  {
    id: 5,
    category: 'Ciencias',
    icon: '🔬',
    title: 'Curiosidades científicas',
    description: 'Explora algunos datos sorprendentes sobre nuestro mundo.',
    level: 'Principiante',
    time: '4 minutos',
    color: 'science',
    content: [
      'La ciencia nos permite comprender cómo funciona el mundo mediante la observación, las preguntas y los experimentos.',
      'El agua puede encontrarse en tres estados principales: sólido, líquido y gaseoso.',
      'El hielo es agua en estado sólido, el agua que bebemos es líquida y el vapor de agua es gaseoso.'
    ],
    question: '¿En qué estado se encuentra el hielo?',
    answers: ['Líquido', 'Gaseoso', 'Sólido'],
    correct: 'Sólido',
    explanation: '¡Muy bien! El hielo es agua en estado sólido.'
  },
  {
    id: 6,
    category: 'Cultura general',
    icon: '🌎',
    title: 'Exploradores del conocimiento',
    description: 'Aprende datos interesantes sobre el planeta y el universo.',
    level: 'Principiante',
    time: '5 minutos',
    color: 'general',
    content: [
      'Nuestro planeta se llama Tierra y forma parte del sistema solar.',
      'La Tierra gira alrededor del Sol y también gira sobre su propio eje.',
      'El movimiento de rotación de la Tierra es el responsable de que tengamos el día y la noche.'
    ],
    question: '¿Alrededor de qué estrella gira la Tierra?',
    answers: ['La Luna', 'El Sol', 'Marte'],
    correct: 'El Sol',
    explanation: '¡Correcto! La Tierra gira alrededor del Sol.'
  }
];

const categories = [
  'Todos',
  'Matemáticas',
  'Lógica',
  'Ajedrez',
  'Dominó',
  'Ciencias',
  'Cultura general'
];

export default function Biblioteca() {
  const [category, setCategory] = useState('Todos');
  const [search, setSearch] = useState('');
  const [selectedLesson, setSelectedLesson] = useState(null);
  const [selectedAnswer, setSelectedAnswer] = useState('');
  const [result, setResult] = useState(null);
  const [completed, setCompleted] = useState([]);

  // Recuperar las lecciones completadas desde PostgreSQL
useEffect(() => {
  async function loadProgress() {
    try {
      const data = await api.libraryProgress();
      setCompleted(data.completed_lessons || []);
    } catch (error) {
      console.error('Error al cargar el progreso:', error);
    }
  }

  loadProgress();
}, []);

  const filteredLessons = lessons.filter((lesson) => {
    const matchesCategory =
      category === 'Todos' || lesson.category === category;

    const matchesSearch =
      lesson.title.toLowerCase().includes(search.toLowerCase()) ||
      lesson.description.toLowerCase().includes(search.toLowerCase());

    return matchesCategory && matchesSearch;
  });

  function openLesson(lesson) {
    setSelectedLesson(lesson);
    setSelectedAnswer('');
    setResult(null);
  }

  function closeLesson() {
    setSelectedLesson(null);
    setSelectedAnswer('');
    setResult(null);
  }

async function checkAnswer() {
  if (!selectedAnswer || !selectedLesson) return;

  try {
    const data = await api.attemptLibraryLesson(
      selectedLesson.id,
      selectedAnswer
    );

    setResult({
      correct: data.correct,
      message: data.explanation
    });

    if (data.correct) {
      setCompleted(previous => {
        if (previous.includes(selectedLesson.id)) {
          return previous;
        }

        return [...previous, selectedLesson.id];
      });
    }
  } catch (error) {
    console.error('Error al comprobar la respuesta:', error);

    setResult({
      correct: false,
      message: 'No se pudo comprobar tu respuesta. Inténtalo nuevamente.'
    });
  }
}

  return (
    <main className="library-page">

      {!selectedLesson ? (
        <>
          <section className="library-hero">
            <div className="library-hero-content">
              <span className="library-eyebrow">
                📚 TU ESPACIO PARA APRENDER
              </span>

              <h1>¡Bienvenido a la Biblioteca de aprendizaje!</h1>

              <p>
                Explora nuevos conocimientos, descubre curiosidades
                y aprende algo diferente cada día. ¡La aventura de
                aprender nunca termina!
              </p>

              <div className="library-hero-stats">
                <div>
                  <strong>{lessons.length}</strong>
                  <span>Lecciones</span>
                </div>

                <div>
                  <strong>{completed.length}</strong>
                  <span>Aprendidas</span>
                </div>
              </div>
            </div>

            <div className="library-mascot">
              <img
                src="/robo-ludex.svg"
                alt="Ludi, tu compañero de aprendizaje"
              />
              <div className="library-speech">
                ¡Vamos a descubrir cosas nuevas! ⭐
              </div>
            </div>
          </section>

          <section className="library-intro">
            <div>
              <span className="library-eyebrow">ZONA DE CONOCIMIENTO</span>
              <h2>¿Qué quieres aprender hoy?</h2>
              <p>
                Elige un tema y comienza una nueva aventura de aprendizaje.
              </p>
            </div>
          </section>

          <section className="library-tools">
            <div className="library-search">
              <span>🔎</span>
              <input
                type="text"
                placeholder="Buscar una lección..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Buscar lecciones"
              />
            </div>

            <div className="library-categories">
              {categories.map((item) => (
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
            {filteredLessons.length > 0 ? (
              filteredLessons.map((lesson) => (
                <article
                  className={`library-card library-${lesson.color}`}
                  key={lesson.id}
                >
                  <div className="library-card-top">
                    <span className="library-card-icon">
                      {lesson.icon}
                    </span>

                    {completed.includes(lesson.id) && (
                      <span className="library-completed">
                        ✓ Aprendida
                      </span>
                    )}
                  </div>

                  <span className="library-card-category">
                    {lesson.category}
                  </span>

                  <h3>{lesson.title}</h3>

                  <p>{lesson.description}</p>

                  <div className="library-card-info">
                    <span>📘 {lesson.level}</span>
                    <span>⏱️ {lesson.time}</span>
                  </div>

                  <button
                    type="button"
                    className="library-open-button"
                    onClick={() => openLesson(lesson)}
                  >
                    Explorar lección →
                  </button>
                </article>
              ))
            ) : (
              <div className="library-empty">
                <span>🔍</span>
                <h3>No encontramos esa lección</h3>
                <p>Prueba con otra palabra o selecciona otro tema.</p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setCategory('Todos');
                  }}
                >
                  Ver todas las lecciones
                </button>
              </div>
            )}
          </section>

          <section className="library-tip">
            <span>💡</span>
            <div>
              <strong>Un consejo de Ludi</strong>
              <p>
                No necesitas aprender todo en un solo día.
                ¡Cada pequeño descubrimiento te acerca a una nueva meta!
              </p>
            </div>
          </section>
        </>
      ) : (
        <section className="library-lesson-view">
          <button
            type="button"
            className="library-back-button"
            onClick={closeLesson}
          >
            ← Volver a la biblioteca
          </button>

          <div className={`library-lesson-header library-${selectedLesson.color}`}>
            <span>{selectedLesson.icon}</span>
            <div>
              <small>{selectedLesson.category}</small>
              <h1>{selectedLesson.title}</h1>
              <p>{selectedLesson.time} de lectura</p>
            </div>
          </div>

          <article className="library-reading">
            <span className="library-eyebrow">APRENDE ALGO NUEVO</span>
            <h2>¡Comencemos!</h2>

            {selectedLesson.content.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </article>

          <article className="library-quiz">
            <span className="library-eyebrow">PON A PRUEBA LO APRENDIDO</span>
            <h2>🧩 ¡Es hora de practicar!</h2>
            <h3>{selectedLesson.question}</h3>

            <div className="library-answers">
              {selectedLesson.answers.map((answer) => (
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
              <button
                type="button"
                className="library-check-button"
                disabled={!selectedAnswer}
                onClick={checkAnswer}
              >
                Comprobar respuesta
              </button>
            )}

            {result && (
              <div className={`library-feedback ${result.correct ? 'success' : 'error'}`}>
                <strong>
                  {result.correct ? '🎉 ¡Excelente trabajo!' : '💪 ¡Puedes intentarlo de nuevo!'}
                </strong>
                <p>{result.message}</p>

                {!result.correct && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAnswer('');
                      setResult(null);
                    }}
                  >
                    Volver a intentar
                  </button>
                )}
              </div>
            )}
          </article>

          <button
            type="button"
            className="library-back-button"
            onClick={closeLesson}
          >
            ← Regresar a todas las lecciones
          </button>
        </section>
      )}

    </main>
  );
}
