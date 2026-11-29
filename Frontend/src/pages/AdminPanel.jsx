
import { useEffect, useState } from 'react';
import { api } from '../api';

const ROLE_LABEL = {
  student: 'Estudiante',
  teacher: 'Docente',
  admin: 'Administrador'
};

const EMPTY_FORM = {
  username: '',
  password: '',
  full_name: '',
  role: 'student',
  group_name: '6-A'
};

export default function AdminPanel() {
  const [tab, setTab] = useState('overview');
  const [users, setUsers] = useState([]);
  const [content, setContent] = useState(null);

  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [editingUser, setEditingUser] = useState(null);
  const [editingChallenge, setEditingChallenge] = useState(null);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);

  async function loadUsers() {
    try {
      const response = await api.adminUsers();
      setUsers(response.users || []);
    } catch (err) {
      setError(err.message);
    }
  }

  async function loadContent() {
    try {
      const response = await api.adminContent();
      setContent(response);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

useEffect(() => {
  if ((tab === 'content' || tab === 'overview') && !content) {
    loadContent();
  }
}, [tab, content]);

  async function createUser(e) {
    e.preventDefault();
    setError('');
    setMsg('');

    if (form.password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    try {
      setLoading(true);
      await api.adminCreateUser(form);

      setMsg('Usuario creado correctamente.');
      setForm({ ...EMPTY_FORM });
      await loadUsers();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function startEditingUser(user) {
    setEditingUser({
      id: user.id,
      full_name: user.full_name || '',
      role: user.role,
      group_name: user.group_name || '',
      password: ''
    });

    setError('');
    setMsg('');
  }

  async function saveUser() {
    setError('');
    setMsg('');

    if (!editingUser.full_name.trim()) {
      setError('Escribe el nombre completo.');
      return;
    }

    if (editingUser.password && editingUser.password.length < 8) {
      setError('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }

    const payload = {
      full_name: editingUser.full_name,
      role: editingUser.role,
      group_name:
        editingUser.role === 'admin'
          ? null
          : editingUser.group_name.trim()
    };

    if (editingUser.password) {
      payload.password = editingUser.password;
    }

    try {
      setLoading(true);

      await api.adminUpdateUser(editingUser.id, payload);

      setEditingUser(null);
      setMsg('Usuario actualizado correctamente.');
      await loadUsers();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function removeUser(id) {
    const confirmed = confirm(
      '¿Eliminar este usuario y todo su progreso? Esta acción no se puede deshacer.'
    );

    if (!confirmed) return;

    setError('');
    setMsg('');

    try {
      await api.adminDeleteUser(id);
      setMsg('Usuario eliminado correctamente.');
      await loadUsers();
    } catch (err) {
      setError(err.message);
    }
  }


async function saveChallenge() {
  setError('');
  setMsg('');

  if (!editingChallenge.prompt.trim()) {
    setError('La pregunta no puede estar vacía.');
    return;
  }

  if (!Array.isArray(editingChallenge.options) ||
      editingChallenge.options.length < 2 ||
      editingChallenge.options.length > 6 ||
      editingChallenge.options.some(option => !option.trim())) {
    setError('El reto debe tener entre 2 y 6 opciones válidas.');
    return;
  }

  if (
    editingChallenge.correct_index < 0 ||
    editingChallenge.correct_index >= editingChallenge.options.length
  ) {
    setError('Selecciona una respuesta correcta válida.');
    return;
  }

  if (
    !Number.isInteger(Number(editingChallenge.points)) ||
    Number(editingChallenge.points) < 1 ||
    Number(editingChallenge.points) > 1000
  ) {
    setError('Los puntos deben estar entre 1 y 1000.');
    return;
  }

  try {
    setLoading(true);

    await api.adminUpdateChallenge(editingChallenge.id, {
      prompt: editingChallenge.prompt,
      options: editingChallenge.options,
      correct_index: Number(editingChallenge.correct_index),
      explanation: editingChallenge.explanation,
      hint: editingChallenge.hint,
      points: Number(editingChallenge.points)
    });

    setEditingChallenge(null);
    setMsg('Reto actualizado correctamente.');
    await loadContent();
  } catch (err) {
    setError(err.message);
  } finally {
    setLoading(false);
  }
}
.3

  const filteredUsers = users.filter(user => {
    const text = `${user.full_name} ${user.username}`.toLowerCase();

    const matchesSearch = text.includes(search.toLowerCase());
    const matchesRole =
      roleFilter === 'all' || user.role === roleFilter;

    return matchesSearch && matchesRole;
  });

  const totalStudents = users.filter(u => u.role === 'student').length;
  const totalTeachers = users.filter(u => u.role === 'teacher').length;
  const totalAdmins = users.filter(u => u.role === 'admin').length;

  return (
    <div className="page admin-page">

      <div className="admin-heading">
        <div>
          <h2>Centro de administración</h2>
          <p style={{ color: 'var(--muted)' }}>
            Gestiona los usuarios y los contenidos educativos de LUDEX.
          </p>
        </div>
      </div>

      {/* Indicadores */}
      <div className="grid-2 admin-stats">
        <div className="card">
          <span style={{ color: 'var(--muted)' }}>Usuarios registrados</span>
          <h2>{users.length}</h2>
        </div>

        <div className="card">
          <span style={{ color: 'var(--muted)' }}>Estudiantes</span>
          <h2>{totalStudents}</h2>
        </div>

        <div className="card">
          <span style={{ color: 'var(--muted)' }}>Docentes</span>
          <h2>{totalTeachers}</h2>
        </div>

        <div className="card">
          <span style={{ color: 'var(--muted)' }}>Administradores</span>
          <h2>{totalAdmins}</h2>
        </div>
      </div>

      {/* Navegación */}
<div className="tabs">

  <button
    className={tab === 'overview' ? 'active' : ''}
    onClick={() => {
      setTab('overview');
      setError('');
      setMsg('');
      setEditingUser(null);
      setEditingChallenge(null);
    }}
  >
    Inicio
  </button>

  <button
    className={tab === 'users' ? 'active' : ''}
    onClick={() => {
      setTab('users');
      setError('');
      setMsg('');
      setEditingChallenge(null);
    }}
  >
    Usuarios
  </button>

  <button
    className={tab === 'content' ? 'active' : ''}
    onClick={() => {
      setTab('content');
      setError('');
      setMsg('');
      setEditingUser(null);
      setEditingChallenge(null);
    }}
  >
    Contenidos
  </button>

</div>


      {error && <div className="error-box">{error}</div>}

      {msg && (
        <div className="card" style={{
          borderColor: 'var(--teal)',
          marginBottom: 14
        }}>
          {msg}
        </div>
      )}

      {/* GESTIÓN DE USUARIOS */}

{/* INICIO DEL ADMINISTRADOR */}
{tab === 'overview' && (
  <div className="admin-overview">

    <div className="admin-welcome card">
      <div className="admin-welcome-text">
        <span className="tag">CENTRO DE CONTROL</span>
        <h2>¡Hola, administrador!</h2>
        <p>
          Bienvenido a LUDEX. Desde aquí puedes supervisar
          los usuarios y gestionar las experiencias educativas.
        </p>

        <div className="btns">
          <button
            className="btn primary"
            onClick={() => setTab('users')}
          >
            Gestionar usuarios
          </button>

          <button
            className="btn ghost"
            onClick={() => setTab('content')}
          >
            Ver contenidos
          </button>
        </div>
      </div>

      <img
        src="/robo-ludex.svg"
        alt="Ludi, robot de LUDEX"
        className="admin-mascot"
      />
    </div>

    <div>
      <h3>Resumen general</h3>
      <div className="grid-2 admin-stats">

        <div className="card">
          <span>Usuarios registrados</span>
          <h2>{users.length}</h2>
          <small>Todos los perfiles</small>
        </div>

        <div className="card">
          <span>Estudiantes</span>
          <h2>{totalStudents}</h2>
          <small>Perfiles de aprendizaje</small>
        </div>

        <div className="card">
          <span>Docentes</span>
          <h2>{totalTeachers}</h2>
          <small>Perfiles educativos</small>
        </div>

        <div className="card">
          <span>Administradores</span>
          <h2>{totalAdmins}</h2>
          <small>Perfiles administrativos</small>
        </div>

        <div className="card">
          <span>Niveles educativos</span>
          <h2>{content?.levels?.length ?? '...'}</h2>
          <small>Registrados en LUDEX</small>
        </div>

        <div className="card">
          <span>Retos educativos</span>
          <h2>{content?.challenges?.length ?? '...'}</h2>
          <small>Actividades disponibles</small>
        </div>

      </div>
    </div>

    <div className="card admin-quick-access">
      <h3>¿Qué deseas administrar?</h3>

      <div className="grid-2">
        <button
          className="btn ghost"
          onClick={() => setTab('users')}
        >
          <strong>Usuarios</strong>
          <span>Crear, consultar y editar cuentas.</span>
        </button>

        <button
          className="btn ghost"
          onClick={() => setTab('content')}
        >
          <strong>Contenidos</strong>
          <span>Administrar preguntas, opciones y puntos.</span>
        </button>
      </div>
    </div>

  </div>
)}

      {tab === 'users' && (
        <>
          <div className="card">
            <h3>Registrar nuevo usuario</h3>

            <form onSubmit={createUser}>
              <div className="grid-2">

                <div>
                  <label>Nombre completo</label>
                  <input
                    value={form.full_name}
                    onChange={e =>
                      setForm(f => ({
                        ...f,
                        full_name: e.target.value
                      }))
                    }
                    required
                  />
                </div>

                <div>
                  <label>Nombre de usuario</label>
                  <input
                    value={form.username}
                    onChange={e =>
                      setForm(f => ({
                        ...f,
                        username: e.target.value
                      }))
                    }
                    required
                  />
                </div>

                <div>
                  <label>Contraseña</label>
                  <input
                    type="password"
                    minLength="8"
                    value={form.password}
                    onChange={e =>
                      setForm(f => ({
                        ...f,
                        password: e.target.value
                      }))
                    }
                    required
                  />
                  <small style={{ color: 'var(--muted)' }}>
                    Mínimo 8 caracteres.
                  </small>
                </div>

                <div>
                  <label>Rol</label>
                  <select
                    value={form.role}
                    onChange={e =>
                      setForm(f => ({
                        ...f,
                        role: e.target.value
                      }))
                    }
                  >
                    <option value="student">Estudiante</option>
                    <option value="teacher">Docente</option>
                    <option value="admin">Administrador</option>
                  </select>
                </div>

                {form.role !== 'admin' && (
                  <div>
                    <label>Grupo</label>
                    <input
                      value={form.group_name}
                      onChange={e =>
                        setForm(f => ({
                          ...f,
                          group_name: e.target.value
                        }))
                      }
                      placeholder="Ejemplo: 6-A"
                    />
                  </div>
                )}
              </div>

              <div className="btns">
                <button
                  className="btn primary"
                  type="submit"
                  disabled={loading}
                >
                  {loading ? 'Guardando...' : 'Crear usuario'}
                </button>
              </div>
            </form>
          </div>

          {/* BUSCADOR Y FILTROS */}
          <div className="card">
            <h3>Usuarios registrados</h3>

            <div className="grid-2">
              <div>
                <label>Buscar usuario</label>
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Nombre o nombre de usuario..."
                />
              </div>

              <div>
                <label>Filtrar por rol</label>
                <select
                  value={roleFilter}
                  onChange={e => setRoleFilter(e.target.value)}
                >
                  <option value="all">Todos los roles</option>
                  <option value="student">Estudiantes</option>
                  <option value="teacher">Docentes</option>
                  <option value="admin">Administradores</option>
                </select>
              </div>
            </div>

            <p style={{ color: 'var(--muted)', fontSize: 13 }}>
              Mostrando {filteredUsers.length} de {users.length} usuarios.
            </p>

            <div style={{ overflowX: 'auto' }}>
              <table className="t">
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Usuario</th>
                    <th>Rol</th>
                    <th>Grupo</th>
                    <th>Acciones</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredUsers.map(user => (
                    <tr key={user.id}>
                      <td>{user.full_name}</td>
                      <td>{user.username}</td>
                      <td>
                        <span className="tag">
                          {ROLE_LABEL[user.role] || user.role}
                        </span>
                      </td>
                      <td>{user.group_name || '—'}</td>
                      <td>
                        <div className="btns">
                          <button
                            className="btn ghost"
                            type="button"
                            onClick={() => startEditingUser(user)}
                          >
                            Editar
                          </button>

                          <button
                            className="btn ghost"
                            type="button"
                            onClick={() => removeUser(user.id)}
                          >
                            Eliminar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan="5" style={{ textAlign: 'center' }}>
                        No se encontraron usuarios.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* EDICIÓN DE USUARIO */}
          {editingUser && (
            <div className="card">
              <h3>Editar usuario</h3>

              <div className="grid-2">
                <div>
                  <label>Nombre completo</label>
                  <input
                    value={editingUser.full_name}
                    onChange={e =>
                      setEditingUser(v => ({
                        ...v,
                        full_name: e.target.value
                      }))
                    }
                  />
                </div>

                <div>
                  <label>Rol</label>
                  <select
                    value={editingUser.role}
                    onChange={e =>
                      setEditingUser(v => ({
                        ...v,
                        role: e.target.value
                      }))
                    }
                  >
                    <option value="student">Estudiante</option>
                    <option value="teacher">Docente</option>
                    <option value="admin">Administrador</option>
                  </select>
                </div>

                {editingUser.role !== 'admin' && (
                  <div>
                    <label>Grupo</label>
                    <input
                      value={editingUser.group_name}
                      onChange={e =>
                        setEditingUser(v => ({
                          ...v,
                          group_name: e.target.value
                        }))
                      }
                      placeholder="Ejemplo: 6-A"
                    />
                  </div>
                )}

                <div>
                  <label>Nueva contraseña (opcional)</label>
                  <input
                    type="password"
                    minLength="8"
                    value={editingUser.password}
                    onChange={e =>
                      setEditingUser(v => ({
                        ...v,
                        password: e.target.value
                      }))
                    }
                    placeholder="Dejar vacío para conservarla"
                  />
                </div>
              </div>

              <div className="btns">
                <button
                  className="btn ghost"
                  type="button"
                  onClick={() => setEditingUser(null)}
                >
                  Cancelar
                </button>

                <button
                  className="btn primary"
                  type="button"
                  onClick={saveUser}
                  disabled={loading}
                >
                  {loading ? 'Guardando...' : 'Guardar cambios'}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* GESTIÓN DE CONTENIDOS */}
      {tab === 'content' && (
        <div className="card">
          <h3>Biblioteca de contenidos</h3>

          {!content ? (
            <p style={{ color: 'var(--muted)' }}>
              Cargando niveles y retos...
            </p>
          ) : (
            <>
              <p style={{ color: 'var(--muted)' }}>
                Administra los niveles y las preguntas de los retos educativos.
              </p>

              {content.levels.map(level => (
                <div key={level.id} style={{ marginBottom: 20 }}>
                  <h3>
                    {level.title}
                    <span className="tag" style={{ marginLeft: 10 }}>
                      {level.game_id}
                    </span>
                  </h3>

                  {content.challenges
                    .filter(challenge => challenge.level_id === level.id)
                    .map(challenge => (
                      <div
                        key={challenge.id}
                        className="card"
                        style={{ margin: '10px 0' }}
                      >
                      
{editingChallenge?.id === challenge.id ? (
  <div className="challenge-editor">

    <h4>Editar reto educativo</h4>

    <label>Pregunta</label>
    <textarea
      value={editingChallenge.prompt}
      onChange={e =>
        setEditingChallenge(v => ({
          ...v,
          prompt: e.target.value
        }))
      }
    />

    <label>Opciones de respuesta</label>

    {(editingChallenge.options || []).map((option, index) => (
      <div key={index} className="option-editor">
        <input
          value={option}
          onChange={e => {
            const options = [...editingChallenge.options];
            options[index] = e.target.value;

            setEditingChallenge(v => ({
              ...v,
              options
            }));
          }}
          placeholder={`Opción ${index + 1}`}
        />

        <label className="correct-option">
          <input
            type="radio"
            name={`correct-${challenge.id}`}
            checked={Number(editingChallenge.correct_index) === index}
            onChange={() =>
              setEditingChallenge(v => ({
                ...v,
                correct_index: index
              }))
            }
          />
          Respuesta correcta
        </label>

        <button
          type="button"
          className="btn ghost"
          disabled={editingChallenge.options.length <= 2}
          onClick={() => {
            const options = editingChallenge.options.filter(
              (_, i) => i !== index
            );

            let correct = Number(editingChallenge.correct_index);

            if (correct === index) {
              correct = 0;
            } else if (correct > index) {
              correct--;
            }

            setEditingChallenge(v => ({
              ...v,
              options,
              correct_index: correct
            }));
          }}
        >
          Quitar
        </button>
      </div>
    ))}

    <button
      type="button"
      className="btn ghost"
      disabled={editingChallenge.options.length >= 6}
      onClick={() =>
        setEditingChallenge(v => ({
          ...v,
          options: [...v.options, '']
        }))
      }
    >
      + Agregar opción
    </button>

    <label>Explicación de la respuesta</label>
    <textarea
      value={editingChallenge.explanation || ''}
      onChange={e =>
        setEditingChallenge(v => ({
          ...v,
          explanation: e.target.value
        }))
      }
    />

    <label>Pista para el estudiante</label>
    <textarea
      value={editingChallenge.hint || ''}
      onChange={e =>
        setEditingChallenge(v => ({
          ...v,
          hint: e.target.value
        }))
      }
    />

    <label>Puntos del reto</label>
    <input
      type="number"
      min="1"
      max="1000"
      value={editingChallenge.points}
      onChange={e =>
        setEditingChallenge(v => ({
          ...v,
          points: Number(e.target.value)
        }))
      }
    />

    <div className="btns">
      <button
        type="button"
        className="btn ghost"
        onClick={() => setEditingChallenge(null)}
      >
        Cancelar
      </button>

      <button
        type="button"
        className="btn primary"
        disabled={loading}
        onClick={saveChallenge}
      >
        {loading ? 'Guardando...' : 'Guardar cambios'}
      </button>
    </div>

  </div>
) : (

                          <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 12
                          }}>
                            <div>
                              <strong>{challenge.prompt}</strong>
                              <p style={{
                                color: 'var(--muted)',
                                fontSize: 13
                              }}>
                                {challenge.points} puntos
                              </p>
                            </div>

                            <button
                              className="btn ghost"
                              type="button"
                              onClick={() =>
                                setEditingChallenge({ ...challenge })
                              }
                            >
                              Editar
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
