import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  async function onSubmit(e) {
    e.preventDefault(); setError(''); setLoading(true);
    try {
      const user = await login(username.trim(), password);
      if (user.role === 'student') navigate('/');
      else if (user.role === 'teacher') navigate('/docente');
      else navigate('/admin');
    } catch (err) {
      setError(err.message || 'No se pudo iniciar sesión');
    } finally { setLoading(false); }
  }

  return (
    <main className="login-scene">
      <div className="login-spark spark-one">✦</div><div className="login-spark spark-two">✧</div>
      <section className="login-adventure">
        <div className="login-hero">
          <div className="login-brand"><img src="/ludex-logo.svg" alt="" /><span>LUDEX</span></div>
          <div className="login-hero-copy">
            <span className="eyebrow">¡Una aventura te espera!</span>
            <h1>Aprender es<br /><em>todo un juego.</em></h1>
            <p>Explora mundos, resuelve desafíos y gana estrellas mientras aprendes.</p>
          </div>
          <img className="login-robot" src="/robo-ludex.svg" alt="Robo, tu compañero de aventuras" />
          <div className="login-orbit orbit-a">★</div><div className="login-orbit orbit-b">✦</div>
          <div className="login-bottom-note">PIENSA · JUEGA · DESCUBRE</div>
        </div>
        <div className="login-form-panel">
          <div className="form-heading"><span className="form-icon">🚀</span><div>
            <span className="eyebrow">¡Qué bueno tenerte aquí!</span><h2>Entra a tu mundo</h2>
            <p>Ingresa tus datos para continuar la aventura.</p>
          </div></div>
          <form onSubmit={onSubmit}>
            <label htmlFor="username">Tu usuario</label>
            <input id="username" value={username} onChange={e => setUsername(e.target.value)} autoFocus placeholder="Escribe tu usuario" autoComplete="username" required />
            <label htmlFor="password">Tu contraseña</label>
            <input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Escribe tu contraseña" autoComplete="current-password" required />
            {error && <div className="error-box" role="alert">{error}</div>}
            <button className="btn primary login-submit" type="submit" disabled={loading}>
              {loading ? 'Preparando tu aventura…' : '¡Vamos a jugar!'} <span aria-hidden="true">➜</span>
            </button>
          </form>
          <div className="login-safe-note"><span>🛡️</span> Tu aventura está protegida.</div>
        </div>
      </section>
      <p className="login-footer">LUDEX · Aprende jugando, crece explorando.</p>
    </main>
  );
}
