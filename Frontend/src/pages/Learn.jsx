import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api } from '../api';

const GAME_LABELS = { chess: 'Ajedrez', domino: 'Dominó', math: 'Matemáticas', logic: 'Lógica y razonamiento', statistics: 'Estadística y probabilidad', science: 'Ciencias', culture: 'Cultura general' };

export default function Learn() {
  const { levelId } = useParams();
  const [level, setLevel] = useState(null);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    setLevel(null);
    setError('');
    api.level(levelId).then(r => setLevel({ ...r.level, progress: r.progress })).catch(e => setError(e.message));
  }, [levelId]);

  if (error) return <div className="page"><div className="error-box">{error}</div></div>;
  if (!level) return <div className="loading">Cargando lección…</div>;

  async function goPractice() {
    try {
      if (level.progress?.stage === 'learn') await api.advanceStage(levelId);
      navigate(`/nivel/${levelId}/practica`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <div className="crumb">{GAME_LABELS[level.game_id] || 'Aprendizaje'} › {level.title} › <b>Aprende</b></div>
      <div className="page">
        <div className="card">
          <span className="tag">Aprende</span>
          <h2 style={{ marginTop: 8 }}>{level.lesson_title}</h2>
          <p>{level.lesson_body}</p>
        </div>
        <div className="card" style={{ borderColor: 'var(--teal)' }}>
          <span className="tag teal">Conexión con el tema</span>
          <p style={{ marginTop: 8, marginBottom: 0 }}>{level.math_connection}</p>
        </div>
        <div className="learning-methods">
          <div className="card">
            <span className="tag">1 · Observa</span>
            <h3>Busca patrones</h3>
            <p>Observa la información y reconoce patrones, relaciones o características importantes.</p>
          </div>
          <div className="card">
            <span className="tag">2 · Piensa</span>
            <h3>Explica tu decisión</h3>
            <p>Explica con tus palabras cómo llegaste a una respuesta o conclusión.</p>
          </div>
          <div className="card">
            <span className="tag">3 · Practica</span>
            <h3>Comprueba</h3>
            <p>Comprueba tu respuesta, aprende de los errores y vuelve a intentarlo con otra situación.</p>
          </div>
        </div>
        <div className="btns">
          <Link className="btn ghost" to="/">Volver al mapa</Link>
          <button className="btn primary" onClick={goPractice}>Ir a practicar</button>
        </div>
      </div>
    </>
  );
}