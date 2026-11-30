import { useMemo, useState } from 'react';
import { api } from '../api';

const CONTENT_TYPES = [
  { key: 'levels', label: 'Niveles', listKey: 'levels' },
  { key: 'challenges', label: 'Retos', listKey: 'challenges' },
  { key: 'diagnostic_questions', label: 'Diagnóstico', listKey: 'diagnostic_questions' },
  { key: 'practice_questions', label: 'Prácticas', listKey: 'practice_questions' },
  { key: 'discovery_activities', label: 'Descubrimiento', listKey: 'discovery_activities' },
  { key: 'library_lessons', label: 'Biblioteca', listKey: 'library_lessons' }
];

const FIELDS = {
  levels: [
    { name: 'game_id', label: 'Módulo', type: 'game' },
    { name: 'order_index', label: 'Orden del nivel', type: 'number' },
    { name: 'title', label: 'Nombre del nivel' },
    { name: 'lesson_title', label: 'Título de la lección' },
    { name: 'lesson_body', label: 'Contenido de la lección', type: 'textarea' },
    { name: 'math_connection', label: 'Conexión educativa', type: 'textarea' }
  ],
  challenges: [
    { name: 'level_id', label: 'Nivel', type: 'level' },
    { name: 'order_index', label: 'Orden del reto', type: 'number' },
    { name: 'topic', label: 'Tema' },
    { name: 'prompt', label: 'Pregunta', type: 'textarea' },
    { name: 'options', label: 'Opciones (una por línea)', type: 'lines' },
    { name: 'correct_index', label: 'Índice de respuesta correcta (comienza en 0)', type: 'number' },
    { name: 'explanation', label: 'Explicación', type: 'textarea' },
    { name: 'hint', label: 'Pista', type: 'textarea' },
    { name: 'points', label: 'Puntos', type: 'number' },
    { name: 'difficulty', label: 'Dificultad', type: 'difficulty' }
  ],
  diagnostic_questions: [
    { name: 'order_index', label: 'Orden de la pregunta', type: 'number' },
    { name: 'topic', label: 'Tema' },
    { name: 'prompt', label: 'Pregunta', type: 'textarea' },
    { name: 'options', label: 'Opciones (una por línea)', type: 'lines' },
    { name: 'correct_index', label: 'Índice de respuesta correcta (comienza en 0)', type: 'number' },
    { name: 'difficulty', label: 'Dificultad', type: 'difficulty' }
  ],
  practice_questions: [
    { name: 'level_id', label: 'Nivel', type: 'level' },
    { name: 'order_index', label: 'Orden de la pregunta', type: 'number' },
    { name: 'prompt', label: 'Pregunta', type: 'textarea' },
    { name: 'options', label: 'Opciones (una por línea)', type: 'lines' },
    { name: 'correct_index', label: 'Índice de respuesta correcta (comienza en 0)', type: 'number' },
    { name: 'explanation', label: 'Explicación', type: 'textarea' }
  ],
  discovery_activities: [
    { name: 'category', label: 'Categoría' },
    { name: 'title', label: 'Nombre de la actividad' },
    { name: 'prompt', label: 'Pregunta', type: 'textarea' },
    { name: 'options', label: 'Opciones (una por línea)', type: 'lines' },
    { name: 'correct_index', label: 'Índice de respuesta correcta (comienza en 0)', type: 'number' },
    { name: 'explanation', label: 'Explicación', type: 'textarea' },
    { name: 'points', label: 'Puntos', type: 'number' }
  ],
  library_lessons: [
    { name: 'category', label: 'Categoría' },
    { name: 'icon', label: 'Icono' },
    { name: 'title', label: 'Título' },
    { name: 'description', label: 'Descripción', type: 'textarea' },
    { name: 'level', label: 'Nivel de lectura' },
    { name: 'time', label: 'Tiempo de lectura' },
    { name: 'color', label: 'Estilo', type: 'color' },
    { name: 'content', label: 'Contenido (un párrafo por línea)', type: 'lines' },
    { name: 'question', label: 'Pregunta de comprobación', type: 'textarea' },
    { name: 'answers', label: 'Respuestas (una por línea)', type: 'lines' },
    { name: 'correct_answer', label: 'Respuesta correcta' },
    { name: 'explanation', label: 'Explicación', type: 'textarea' }
  ]
};

function nextOrder(items, field, parentField, parentId) {
  const matching = items.filter(item => !parentField || item[parentField] === parentId);
  return matching.reduce((maximum, item) => Math.max(maximum, item[field] || 0), 0) + 1;
}

function emptyDraft(type, content) {
  const draft = {};
  FIELDS[type].forEach(field => {
    if (field.type === 'number') draft[field.name] = 0;
    else if (field.type === 'lines') draft[field.name] = [];
    else draft[field.name] = '';
  });
  if (type === 'levels') {
    draft.game_id = content.games?.[0]?.id || '';
    draft.order_index = nextOrder(content.levels || [], 'order_index', 'game_id', draft.game_id);
  } else if (type === 'challenges' || type === 'practice_questions') {
    draft.level_id = content.levels?.[0]?.id || '';
    const items = content[type] || [];
    draft.order_index = nextOrder(items, 'order_index', 'level_id', draft.level_id);
    if (type === 'challenges') {
      draft.points = 20;
      draft.difficulty = 'basic';
      draft.hint = '';
      draft.topic = '';
    }
  } else if (type === 'diagnostic_questions') {
    draft.order_index = nextOrder(content.diagnostic_questions || [], 'order_index');
    draft.difficulty = 'basic';
  } else if (type === 'discovery_activities') {
    draft.category = 'logic';
    draft.points = 10;
  } else if (type === 'library_lessons') {
    draft.level = 'Principiante';
    draft.time = '5 minutos';
    draft.color = 'math';
  }
  return draft;
}

function readableTitle(type, item) {
  if (item.title) return item.title;
  if (item.lesson_title) return item.lesson_title;
  return item.prompt;
}

export default function AdminContentManager({ content, onReload }) {
  const [type, setType] = useState(CONTENT_TYPES[0].key);
  const [editor, setEditor] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const selectedType = CONTENT_TYPES.find(item => item.key === type);
  const items = content?.[selectedType.listKey] || [];
  const levelOptions = useMemo(() => content?.levels || [], [content]);

  function startCreate() {
    setError('');
    setMessage('');
    setEditor({ id: null, value: emptyDraft(type, content) });
  }

  function startEdit(item) {
    setError('');
    setMessage('');
    const value = { ...item };
    for (const field of FIELDS[type]) {
      if (field.type === 'number') value[field.name] = Number(value[field.name] || 0);
    }
    setEditor({ id: item.id, value });
  }

  function updateField(name, value) {
    setEditor(current => ({ ...current, value: { ...current.value, [name]: value } }));
  }

  function readField(field) {
    const value = editor.value[field.name] ?? '';
    if (field.type === 'lines') return Array.isArray(value) ? value.join('\n') : value;
    return value;
  }

  async function save(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    const payload = { ...editor.value };
    for (const field of FIELDS[type]) {
      if (field.type === 'lines') {
        const values = payload[field.name];
        payload[field.name] = Array.isArray(values)
          ? values.map(value => value.trim()).filter(Boolean)
          : String(values || '').split(/\r?\n/).map(value => value.trim()).filter(Boolean);
      }
    }
    if (type === 'levels' && editor.id) {
      delete payload.game_id;
      delete payload.order_index;
    }

    try {
      setSaving(true);
      if (editor.id) {
        await api.adminUpdateContent(type, editor.id, payload);
        setMessage('Contenido actualizado.');
      } else {
        await api.adminCreateContent(type, payload);
        setMessage('Contenido agregado.');
      }
      setEditor(null);
      await onReload();
    } catch (err) {
      setError(err.message || 'No se pudo guardar el contenido.');
    } finally {
      setSaving(false);
    }
  }

  async function remove(item) {
    if (!confirm('¿Eliminar este contenido? Si tiene actividad estudiantil asociada, se conservará y no se podrá eliminar.')) return;
    setError('');
    setMessage('');
    try {
      await api.adminDeleteContent(type, item.id);
      setMessage('Contenido eliminado.');
      await onReload();
    } catch (err) {
      setError(err.message || 'No se pudo eliminar el contenido.');
    }
  }

  function fieldControl(field) {
    const value = readField(field);
    const common = {
      id: `content-${field.name}`,
      name: field.name,
      value,
      onChange: event => {
        const next = field.type === 'number' ? Number(event.target.value) : event.target.value;
        if (field.type === 'lines') {
          updateField(field.name, event.target.value);
        } else {
          updateField(field.name, next);
        }
      },
      required: true,
      disabled: saving || (editor.id && type === 'levels' && ['game_id', 'order_index'].includes(field.name))
    };

    if (field.type === 'textarea' || field.type === 'lines') {
      return <textarea {...common} rows={field.type === 'lines' ? 5 : 3} />;
    }
    if (field.type === 'game') {
      return (
        <select {...common}>
          {(content.games || []).map(game => <option key={game.id} value={game.id}>{game.name}</option>)}
        </select>
      );
    }
    if (field.type === 'level') {
      return (
        <select {...common}>
          {levelOptions.map(level => <option key={level.id} value={level.id}>{level.title}</option>)}
        </select>
      );
    }
    if (field.type === 'difficulty') {
      return (
        <select {...common}>
          <option value="basic">Básica</option>
          <option value="intermediate">Intermedia</option>
          <option value="advanced">Avanzada</option>
        </select>
      );
    }
    if (field.type === 'color') {
      return (
        <select {...common}>
          {['math', 'logic', 'chess', 'domino', 'science', 'general'].map(color => (
            <option key={color} value={color}>{color}</option>
          ))}
        </select>
      );
    }
    return <input {...common} type={field.type === 'number' ? 'number' : 'text'} min={field.type === 'number' ? 0 : undefined} />;
  }

  return (
    <section className="card">
      <h3>Administración de contenido educativo</h3>
      <p>Agrega o edita niveles, preguntas, prácticas, actividades y lecciones. Las eliminaciones con historial quedan bloqueadas para proteger los datos del alumnado.</p>
      {!content ? <p>Cargando contenido...</p> : (
        <>
          <div className="tabs" role="tablist" aria-label="Tipo de contenido">
            {CONTENT_TYPES.map(item => (
              <button
                type="button"
                key={item.key}
                className={type === item.key ? 'active' : ''}
                onClick={() => { setType(item.key); setEditor(null); setError(''); setMessage(''); }}
              >
                {item.label} ({content[item.listKey]?.length || 0})
              </button>
            ))}
          </div>

          {error && <div className="error-box" role="alert">{error}</div>}
          {message && <div className="card" role="status">{message}</div>}

          <div className="btns">
            <button type="button" className="btn primary" onClick={startCreate}>Agregar {selectedType.label.toLowerCase()}</button>
          </div>

          {editor && (
            <form className="card" onSubmit={save}>
              <h4>{editor.id ? `Editar ${selectedType.label.toLowerCase()}` : `Agregar ${selectedType.label.toLowerCase()}`}</h4>
              <div className="grid-2">
                {FIELDS[type].map(field => (
                  <div key={field.name}>
                    <label htmlFor={`content-${field.name}`}>{field.label}</label>
                    {fieldControl(field)}
                  </div>
                ))}
              </div>
              <div className="btns">
                <button type="button" className="btn ghost" disabled={saving} onClick={() => setEditor(null)}>Cancelar</button>
                <button type="submit" className="btn primary" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</button>
              </div>
            </form>
          )}

          <div className="grid-2">
            {items.map(item => (
              <article className="card" key={item.id}>
                <h4>{readableTitle(type, item) || 'Contenido sin título'}</h4>
                <p>{item.category || item.topic || item.level_id || item.game_id || item.id}</p>
                <div className="btns">
                  <button type="button" className="btn ghost" onClick={() => startEdit(item)}>Editar</button>
                  <button type="button" className="btn ghost" onClick={() => remove(item)}>Eliminar</button>
                </div>
              </article>
            ))}
          </div>
          {items.length === 0 && <p>No hay elementos en esta categoría todavía.</p>}
        </>
      )}
    </section>
  );
}
