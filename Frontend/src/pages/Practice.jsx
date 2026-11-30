import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Chess } from 'chess.js';
import { api } from '../api';
import ChessBoard from '../components/ChessBoard';
import { DominoTile } from '../components/DominoTile';

const GAME_LABELS = {
  chess: 'Ajedrez',
  domino: 'Dominó',
  math: 'Matemáticas',
  logic: 'Lógica y razonamiento',
  statistics: 'Estadística y probabilidad',
  science: 'Ciencias',
  culture: 'Cultura general'
};
export default function Practice() {
  const { levelId } = useParams();
  const [level, setLevel] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setLevel(null);
    setError('');
    api.level(levelId).then(r => setLevel({ ...r.level, progress: r.progress })).catch(e => setError(e.message));
  }, [levelId]);

  if (error) return <div className="page"><div className="error-box">{error}</div></div>;
  if (!level) return <div className="loading">Cargando práctica…</div>;

  if (level.game_id === 'chess') return <ChessPractice level={level} />;
  if (level.game_id === 'domino') return <DominoPractice level={level} />;
  return <ModulePractice level={level} />;
}

// ---------------- Prácticas por módulo educativo ----------------
function ModulePractice({ level }) {
  const navigate = useNavigate();
  const [questions, setQuestions] = useState(null);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState(null);
  const [checked, setChecked] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const gameName = GAME_LABELS[level.game_id] || 'Práctica';
  const question = questions?.[index];

  useEffect(() => {
    let active = true;
    api.practiceQuestions(level.id)
      .then(response => {
        if (active) setQuestions(response.questions || []);
      })
      .catch(err => {
        if (active) setError(err.message || 'No se pudieron cargar las preguntas de práctica.');
      });
    return () => { active = false; };
  }, [level.id]);

  if (error) return <div className="page"><div className="error-box">{error}</div></div>;
  if (!questions) return <div className="loading">Cargando práctica…</div>;
  if (questions.length === 0) {
    return <div className="page"><div className="error-box">Este nivel todavía no tiene una actividad de práctica configurada.</div></div>;
  }

  function checkAnswer() {
    if (selected === null || checked) return;
    if (selected === question.correct_index) setCorrectCount(count => count + 1);
    setChecked(true);
  }

  function nextQuestion() {
    if (index === questions.length - 1) {
      setFinished(true);
      return;
    }
    setIndex(current => current + 1);
    setSelected(null);
    setChecked(false);
  }

  async function finishPractice() {
    setSaving(true);
    setError('');
    try {
      await api.recordPracticeResult(level.id, {
        activity_type: 'quiz',
        correct_count: correctCount,
        total_questions: questions.length
      });
      if (level.progress?.stage === 'practice') await api.advanceStage(level.id);
      navigate(`/nivel/${level.id}/reto`);
    } catch (err) {
      setError(err.message || 'No fue posible guardar el avance. Inténtalo nuevamente.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="crumb">{gameName} › {level.title} › <b>Practica</b></div>
      <div className="page">
        {!finished ? (
          <>
            <div className="card">
              <span className="tag teal">Actividad interactiva · {index + 1} de {questions.length}</span>
              <div className="bar" style={{ marginTop: 14 }}><i style={{ width: `${((index + (checked ? 1 : 0)) / questions.length) * 100}%` }} /></div>
              <h2 style={{ marginTop: 18 }}>{level.lesson_title}</h2>
              <p>{level.lesson_body}</p>
              <h3 style={{ marginTop: 22 }}>{question.prompt}</h3>
              <div className="opts">
                {question.options.map((option, optionIndex) => (
                  <button
                    key={optionIndex}
                    className={`opt${selected === optionIndex ? ' selected' : ''}${checked && optionIndex === question.correct_index ? ' correct' : ''}${checked && selected === optionIndex && selected !== question.correct_index ? ' wrong' : ''}`}
                    disabled={checked}
                    onClick={() => setSelected(optionIndex)}
                  >
                    {option}
                  </button>
                ))}
              </div>
              {checked && (
                <div className="card" style={{ borderColor: selected === question.correct_index ? 'var(--teal)' : 'var(--yellow)' }}>
                  <b>{selected === question.correct_index ? '¡Muy bien!' : 'Vamos a aprender del error.'}</b>
                  <p style={{ marginBottom: 0 }}>{question.explanation}</p>
                </div>
              )}
            </div>
            <div className="btns">
              <Link className="btn ghost" to="/">Volver al mapa</Link>
              {!checked ? (
                <button className="btn primary" disabled={selected === null} onClick={checkAnswer}>Comprobar respuesta</button>
              ) : (
                <button className="btn primary" onClick={nextQuestion}>{index === questions.length - 1 ? 'Ver resumen' : 'Siguiente actividad'}</button>
              )}
            </div>
          </>
        ) : (
          <div className="card">
            <span className="tag teal">Práctica terminada</span>
            <h2>¡Buen trabajo!</h2>
            <p>Terminaste las actividades de {gameName.toLowerCase()} de este nivel.</p>
            <div className="ring" style={{ background: `conic-gradient(var(--teal) 0 ${(correctCount / questions.length) * 100}%, #DDE3F5 ${(correctCount / questions.length) * 100}% 100%)` }}>
              <div>{Math.round((correctCount / questions.length) * 100)}%</div>
            </div>
            <p>Respuestas correctas: {correctCount} de {questions.length}.</p>
            <p style={{ marginBottom: 0 }}>Recuerda: {level.math_connection}</p>
            {error && <div className="error-box">{error}</div>}
            <div className="btns">
              <button className="btn ghost" onClick={() => { setIndex(0); setSelected(null); setChecked(false); setCorrectCount(0); setFinished(false); }}>Repetir práctica</button>
              <button className="btn primary" disabled={saving} onClick={finishPractice}>{saving ? 'Guardando…' : 'Continuar al reto'}</button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

// ---------------- Ajedrez ----------------
function ChessPractice({ level }) {
  const gameRef = useRef(new Chess());
  const botTimerRef = useRef(null);
  const [, setTick] = useState(0);
  const [selected, setSelected] = useState(null);
  const [lastMove, setLastMove] = useState(null);
  const [isThinking, setIsThinking] = useState(false);
  const [capturedByWhite, setCapturedByWhite] = useState([]);
  const [capturedByBlack, setCapturedByBlack] = useState([]);
  const [message, setMessage] = useState('Tu turno con las piezas blancas.');
  const navigate = useNavigate();

  function forceRender() { setTick(t => t + 1); }

  useEffect(() => () => window.clearTimeout(botTimerRef.current), []);

  function legalTargetsFrom(square) {
    return gameRef.current.moves({ square, verbose: true }).map(m => m.to);
  }

  function finishGame(game, winnerMessage) {
    if (game.isCheckmate()) {
      setMessage(winnerMessage);
      setIsThinking(false);
      return true;
    }
    if (game.isDraw()) {
      setMessage(game.isStalemate() ? '¡Tablas! El rey no está en jaque, pero no hay movimientos legales.' : '¡Partida empatada! Buen esfuerzo.');
      setIsThinking(false);
      return true;
    }
    if (game.isCheck()) setMessage('¡Jaque! Busca una jugada para proteger al rey.');
    return false;
  }

  function botMove() {
    const game = gameRef.current;
    if (game.isGameOver()) {
      setIsThinking(false);
      return;
    }
    const moves = game.moves({ verbose: true });
    if (!moves.length) {
      setIsThinking(false);
      return;
    }
    const scoredMoves = moves.map(move => ({
      move,
      score: (move.captured ? 2 : 0) + (move.promotion ? 1 : 0) + (move.san.includes('+') || move.san.includes('#') ? 1 : 0)
    })).sort((a, b) => b.score - a.score);
    const bestScore = scoredMoves[0].score;
    const choices = scoredMoves.filter(entry => entry.score === bestScore).slice(0, 4);
    const pick = choices[Math.floor(Math.random() * choices.length)].move;
    const playedMove = game.move({ from: pick.from, to: pick.to, promotion: 'q' });
    if (playedMove.captured) setCapturedByBlack(captured => [...captured, playedMove.captured]);
    setLastMove({ from: pick.from, to: pick.to });
    forceRender();
    if (!finishGame(game, 'Jaque mate de las negras. ¡Reinicia y vuelve a intentarlo!')) {
      setIsThinking(false);
      if (!game.isCheck()) setMessage('Tu turno. ¿Qué plan vas a probar ahora?');
    }
  }

  function scheduleBotMove() {
    setIsThinking(true);
    setMessage('¡Buena jugada! El rival está pensando…');
    botTimerRef.current = window.setTimeout(botMove, 550);
  }

  function makeMove(from, to) {
    const game = gameRef.current;
    if (game.isGameOver() || game.turn() !== 'w' || isThinking) return false;
    if (!legalTargetsFrom(from).includes(to)) return false;

    try {
      const move = game.move({ from, to, promotion: 'q' });
      if (move.captured) setCapturedByWhite(captured => [...captured, move.captured]);
      setLastMove({ from: move.from, to: move.to });
      setSelected(null);
      forceRender();
      if (finishGame(game, '¡Jaque mate! Ganaste esta práctica.')) return true;
      scheduleBotMove();
      return true;
    } catch (error) {
      setSelected(null);
      setMessage('Esa jugada no es posible. Prueba con una casilla iluminada.');
      return false;
    }
  }

  function onSquareClick(square) {
    const game = gameRef.current;
    if (game.isGameOver() || game.turn() !== 'w' || isThinking) return;
    if (selected && legalTargetsFrom(selected).includes(square)) {
      makeMove(selected, square);
      return;
    }
    const piece = game.get(square);
    if (piece?.color === 'w') {
      setSelected(current => current === square ? null : square);
      setMessage('Elige una casilla iluminada para mover.');
      return;
    }
    setSelected(null);
  }

  function onPieceDragStart(square) {
    if (gameRef.current.turn() !== 'w' || isThinking || gameRef.current.isGameOver()) return;
    setSelected(square);
    setMessage('Suelta la pieza en una casilla iluminada.');
  }

  function resetBoard() {
    window.clearTimeout(botTimerRef.current);
    gameRef.current = new Chess();
    setSelected(null);
    setLastMove(null);
    setIsThinking(false);
    setCapturedByWhite([]);
    setCapturedByBlack([]);
    setMessage('Tu turno con las piezas blancas.');
    forceRender();
  }

  async function finish() {
    try {
      await api.recordPracticeResult(level.id, {
        activity_type: 'chess',
        correct_count: 0,
        total_questions: 0
      });
      if (level.progress?.stage === 'practice') await api.advanceStage(level.id);
      navigate(`/nivel/${level.id}/reto`);
    } catch (err) {
      setMessage(err.message);
    }
  }

  const targets = selected ? legalTargetsFrom(selected) : [];
  const moveHistory = gameRef.current.history();
  const playerTurn = gameRef.current.turn() === 'w';
  const gameOver = gameRef.current.isGameOver();

  return (
    <>
      <div className="crumb">Ajedrez › {level.title} › <b>Practica</b></div>
      <div className="page">
        <div className="chess-wrap">
          <div className="chess-board-column">
            <div className="chess-board-heading">
              <span className="turn-indicator"><i className={playerTurn ? 'white-turn' : 'black-turn'} />{gameOver ? 'Partida terminada' : isThinking ? 'Rival pensando' : playerTurn ? 'Tu turno · Blancas' : 'Turno del rival · Negras'}</span>
              <span className="move-count">Jugada {gameRef.current.moveNumber()}</span>
            </div>
            <ChessBoard
              chess={gameRef.current}
              selected={selected}
              legalTargets={targets}
              lastMove={lastMove}
              onSquareClick={onSquareClick}
              onPieceDragStart={onPieceDragStart}
              onSquareDrop={square => selected && makeMove(selected, square)}
              canMove={playerTurn && !isThinking && !gameOver}
            />
            <p className="board-help">Arrastra una pieza o tócala y luego elige una casilla iluminada.</p>
          </div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <div className={`card chess-message${isThinking ? ' thinking' : ''}`}>
              <span className="tag teal">{isThinking ? '🤔 Pensando' : gameOver ? '🏁 Final' : '♟ En juego'}</span>
              <p style={{ margin: '10px 0 0' }}>{message}</p>
            </div>
            <div className="card">
              <span className="tag teal">Recuerda</span>
              <p style={{ margin: '8px 0 0' }}>{level.math_connection}</p>
            </div>
            <div className="card captured-card">
              <b>Capturas</b>
              <p><span>Las tuyas:</span> {capturedByWhite.length ? capturedByWhite.map((piece, index) => <span key={index} className="captured-piece">{'♚♛♜♝♞♟'['kqrbnp'.indexOf(piece)]}</span>) : '—'}</p>
              <p><span>Del rival:</span> {capturedByBlack.length ? capturedByBlack.map((piece, index) => <span key={index} className="captured-piece black-captured">{'♚♛♜♝♞♟'['kqrbnp'.indexOf(piece)]}</span>) : '—'}</p>
            </div>
            <div className="card move-history">
              <b>Últimas jugadas</b>
              {moveHistory.length === 0 ? <p>¡Haz la primera jugada!</p> : (
                <ol>
                  {Array.from({ length: Math.ceil(moveHistory.length / 2) }, (_, index) => (
                    <li key={index}><span>{index + 1}.</span> {moveHistory[index * 2]} {moveHistory[index * 2 + 1] || '…'}</li>
                  )).slice(-5)}
                </ol>
              )}
            </div>
            <div className="btns">
              <button className="btn ghost" onClick={resetBoard}>↻ Reiniciar partida</button>
              <Link className="btn ghost" to="/">Volver al mapa</Link>
              <button className="btn primary" disabled={moveHistory.length < 4} onClick={finish}>{moveHistory.length < 4 ? 'Juega al menos 4 movimientos' : 'Ir al reto'}</button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

// ---------------- Dominó ----------------
function createDominoBag() {
  const tiles = [];
  for (let a = 0; a <= 6; a++) {
    for (let b = a; b <= 6; b++) tiles.push({ a, b });
  }
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  return tiles;
}

function DominoPractice({ level }) {
  const bagRef = useRef([]);
  function drawTile() {
    if (bagRef.current.length === 0) bagRef.current = createDominoBag();
    return bagRef.current.pop();
  }
  const [table, setTable] = useState(() => [drawTile()]);
  const [hand, setHand] = useState(() => Array.from({ length: 5 }, () => drawTile()));
  const [selectedIdx, setSelectedIdx] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [placedCount, setPlacedCount] = useState(0);
  const navigate = useNavigate();

  const leftEnd = table[0].a;
  const rightEnd = table[table.length - 1].b;

  function fits(tile) {
    return tile.a === leftEnd || tile.b === leftEnd || tile.a === rightEnd || tile.b === rightEnd;
  }

  const hasPlayableTile = hand.some(fits);

  function drawExtraTile() {
    setHand(current => [...current, drawTile()]);
    setFeedback('No tenías una ficha disponible para jugar. Robaste una nueva ficha.');
  }

  function playTile(idx) {
    const tile = hand[idx];
    if (!fits(tile)) return;
    let piece = { ...tile };
    let newTable;
    if (piece.a === rightEnd) newTable = [...table, piece];
    else if (piece.b === rightEnd) newTable = [...table, { a: piece.b, b: piece.a }];
    else if (piece.b === leftEnd) newTable = [piece, ...table];
    else newTable = [{ a: piece.b, b: piece.a }, ...table];

    setTable(newTable);
    setHand(h => {
      const copy = [...h];
      copy.splice(idx, 1, drawTile());
      return copy;
    });
    setSelectedIdx(null);
    setFeedback(`Colocaste la ficha [${tile.a}|${tile.b}]. Suma de sus puntos: ${tile.a} + ${tile.b} = ${tile.a + tile.b}.`);
    setPlacedCount(c => c + 1);
  }

  async function finish() {
    try {
      await api.recordPracticeResult(level.id, {
        activity_type: 'domino',
        correct_count: 0,
        total_questions: 0
      });
      if (level.progress?.stage === 'practice') await api.advanceStage(level.id);
      navigate(`/nivel/${level.id}/reto`);
    } catch (err) {
      setFeedback(err.message || 'No fue posible guardar el avance.');
    }
  }

  return (
    <>
      <div className="crumb">Dominó › {level.title} › <b>Practica</b></div>
      <div className="page">
        <div className="card">
          <span className="tag">Mesa</span>
          <div className="table-surface" style={{ marginTop: 10 }}>
            {table.map((t, i) => <DominoTile key={i} a={t.a} b={t.b} />)}
          </div>
          <small style={{ color: 'var(--muted)' }}>Extremos abiertos: {leftEnd} y {rightEnd}</small>
        </div>
        <div className="card">
          <span className="tag">Tu mano</span>
          <div className="hand">
            {hand.map((t, i) => (
              <DominoTile key={i} a={t.a} b={t.b} disabled={!fits(t)} selected={selectedIdx === i} onClick={() => playTile(i)} />
            ))}
          </div>
          {!hasPlayableTile && (
            <button className="btn ghost" style={{ marginTop: 12 }} onClick={drawExtraTile}>Robar una ficha</button>
          )}
        </div>
        {feedback && <div className="card" style={{ borderColor: 'var(--teal)' }}>{feedback}</div>}
        <div className="card" style={{ borderColor: 'var(--teal)' }}>
          <span className="tag teal">Recuerda</span>
          <p style={{ margin: '8px 0 0' }}>{level.math_connection}</p>
        </div>
        <div className="btns">
          <Link className="btn ghost" to="/">Volver al mapa</Link>
          <button className="btn primary" disabled={placedCount < 2} onClick={finish}>
            {placedCount < 2 ? `Coloca al menos 2 fichas (${placedCount}/2)` : 'Ir al reto'}
          </button>
        </div>
      </div>
    </>
  );
}