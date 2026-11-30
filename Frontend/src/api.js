const BASE = '/api';

function getToken() {
  return localStorage.getItem('ludex_token');
}

async function request(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });

  let data = null;
  try { data = await res.json(); } catch (e) { /* sin cuerpo */ }

  if (!res.ok) {
    if (res.status === 401 && path !== '/auth/login') {
      localStorage.removeItem('ludex_token');
      window.location.assign('/login');
    }
    const err = new Error((data && data.error) || 'Error de red');
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  catalog: () => request('/catalog'),
  login: (username, password) => request('/auth/login', { method: 'POST', body: { username, password } }),
  me: () => request('/auth/me'),
  ludiChat: (message, history) =>
    request('/ludi/chat', {
      method: 'POST',
      body: { message, history }
    }),

  // Biblioteca de aprendizaje
  libraryLessons: () =>
    request('/library/lessons'),

  libraryProgress: () =>
    request('/library/progress'),

  attemptLibraryLesson: (lessonId, answer) =>
    request(`/library/${lessonId}/attempt`, {
      method: 'POST',
      body: { answer }
    }),

  diagnosticStatus: () => request('/progress/diagnostic/status'),
  diagnosticQuestions: () => request('/progress/diagnostic/questions'),
  diagnosticSubmit: (answers) => request('/progress/diagnostic/submit', { method: 'POST', body: { answers } }),

  route: () => request('/progress/route'),
  // Zona de descubrimiento
  discoveryActivities: () => request('/discovery/activities'),

  attemptDiscovery: (id, selected) =>
    request(`/discovery/activities/${id}/attempt`, {
      method: 'POST',
      body: { selected }
    }),
  level: (id) => request(`/progress/level/${id}`),
  levelChallenges: (id) => request(`/progress/level/${id}/challenges`),
  practiceQuestions: (id) => request(`/progress/level/${id}/practice-questions`),
  recordPracticeResult: (id, result) =>
    request(`/progress/level/${id}/practice-results`, { method: 'POST', body: result }),
  attemptChallenge: (id, selected) => request(`/progress/challenges/${id}/attempt`, { method: 'POST', body: { selected } }),
  advanceStage: (id) => request(`/progress/level/${id}/advance-stage`, { method: 'POST' }),
  levelResults: (id) => request(`/progress/level/${id}/results`),

  teacherSummary: (group) => request(`/teacher/summary${group ? `?group=${encodeURIComponent(group)}` : ''}`),
  teacherStudent: (id) => request(`/teacher/student/${id}`),

  adminUsers: () => request('/admin/users'),
  adminCreateUser: (payload) => request('/admin/users', { method: 'POST', body: payload }),
  adminUpdateUser: (id, payload) => request(`/admin/users/${id}`, { method: 'PUT', body: payload }),
  adminDeleteUser: (id) => request(`/admin/users/${id}`, { method: 'DELETE' }),
  adminContent: () => request('/admin/content'),
  adminCreateContent: (type, payload) => request(`/admin/content/${type}`, { method: 'POST', body: payload }),
  adminUpdateContent: (type, id, payload) => request(`/admin/content/${type}/${id}`, { method: 'PUT', body: payload }),
  adminDeleteContent: (type, id) => request(`/admin/content/${type}/${id}`, { method: 'DELETE' }),
  adminUpdateChallenge: (id, payload) => request(`/admin/content/challenges/${id}`, { method: 'PUT', body: payload })
};

export { getToken };