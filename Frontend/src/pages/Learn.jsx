import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api } from '../api';

export default function Learn() {
  const { levelId } = useParams();
  const [level, setLevel] = useState(null);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    setLevel(null);
    api.level(levelId).then(r => setLevel(r.level)).catch(e => setError(e.message));
  }, [levelId]);

  if (error) return <div className="page"><div className="error-box">{error}</div></div>;
  if (!level) return <div className="loading">Cargando lección…</div>;

  async function goPractice() {
    await api.advanceStage(levelId).catch(() => {});
    navigate(`/nivel/${levelId}/practica`);
  }

  return (
    <>
      <div className="crumb">{level.game_id === 'chess' ? 'Ajedrez' : 'Dominó'} › {level.title} › <b>Aprende</b></div>
      <div className="page">
        <div className="card">
          <span className="tag">Aprende</span>
          <h2 style={{ marginTop: 8 }}>{level.lesson_title}</h2>
          <p>{level.lesson_body}</p>
        </div>
        <div className="card" style={{ borderColor: 'var(--teal)' }}>
          <span className="tag teal">Conexión matemática</span>
          <p style={{ marginTop: 8, marginBottom: 0 }}>{level.math_connection}</p>
        </div>
        <div className="learning-methods">
          <div className="card">
            <span className="tag">1 · Observa</span>
            <h3>Busca patrones</h3>
            <p>Identifica qué cambia y qué permanece igual en el tablero o en la mesa.</p>
          </div>
          <div className="card">
            <span className="tag">2 · Piensa</span>
            <h3>Explica tu decisión</h3>
            <p>Dile a alguien cuál será tu jugada y por qué crees que es adecuada.</p>
          </div>
          <div className="card">
            <span className="tag">3 · Practica</span>
            <h3>Comprueba</h3>
            <p>Revisa el resultado, corrige el error y repite el proceso con una nueva situación.</p>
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