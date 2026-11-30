require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const authRoutes = require('./routes/auth');
const progressRoutes = require('./routes/progress');
const teacherRoutes = require('./routes/teacher');
const adminRoutes = require('./routes/admin');
const ludiRoutes = require('./routes/ludi');
const discoveryRoutes = require('./routes/discovery');
const libraryRoutes = require('./routes/library');
const db = require('./db');
const { isSameOriginRequest } = require('./middleware/cors');

const app = express();
const allowedOrigins = (process.env.FRONTEND_ORIGIN
  ? process.env.FRONTEND_ORIGIN.split(',').map(origin => origin.trim()).filter(Boolean)
  : ['http://localhost:5173', 'http://127.0.0.1:5173']);
const corsMiddleware = cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
      return;
    }
    const error = new Error('Origen no permitido por CORS');
    error.status = 403;
    callback(error);
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
});
app.use((req, res, next) => {
  if (isSameOriginRequest(
    req.get('Origin'),
    req.get('Host'),
    req.get('X-Forwarded-Host')
  )) {
    return next();
  }
  corsMiddleware(req, res, next);
});
app.use(express.json({ limit: '100kb' }));

const authAttempts = new Map();
app.use('/api/auth/login', (req, res, next) => {
  if (req.method !== 'POST') return next();
  const ip = req.ip || 'unknown';
  const now = Date.now();
  const record = authAttempts.get(ip);
  if (!record || record.resetAt <= now) {
    authAttempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return next();
  }
  if (record.count >= 20) {
    return res.status(429).json({ error: 'Demasiados intentos. Espera unos minutos.' });
  }
  record.count += 1;
  next();
});

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use('/api/auth', authRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/teacher', teacherRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/ludi', ludiRoutes);
app.use('/api/discovery', discoveryRoutes);
app.use('/api/library', libraryRoutes);
app.get('/api/health', (req, res) => res.json({
  ok: true,
  service: 'ludex-backend',
  version: '2.0.0',
  timestamp: new Date().toISOString()
}));

app.get('/api/info', (req, res) => res.json({
  name: 'LUDEX Educational API',
  version: '2.0.0',
  description: 'API REST para progreso, contenido, retos y reportes educativos.',
  documentation: '/api/openapi.json'
}));

app.get('/api/catalog', async (req, res, next) => {
  try {
    const games = await db.prepare('SELECT id, name FROM games ORDER BY id').all();
    const levels = await db.prepare(
      'SELECT id, game_id, order_index, title, lesson_title FROM levels ORDER BY game_id, order_index'
    ).all();
    res.json({
      games: games.map(game => ({
        ...game,
        levels: levels.filter(level => level.game_id === game.id)
      }))
    });
  } catch (error) {
    next(error);
  }
});

app.get('/api/openapi.json', (req, res) => {
  res.json({
    openapi: '3.0.3',
    info: { title: 'LUDEX Educational API', version: '2.0.0' },
    servers: [{ url: '/api' }],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }
      }
    },
    paths: {
      '/health': { get: { summary: 'Estado del servicio', responses: { '200': { description: 'Servicio disponible' } } } },
      '/catalog': { get: { summary: 'Catálogo público de juegos y niveles', responses: { '200': { description: 'Catálogo educativo' } } } },
      '/auth/login': { post: { summary: 'Inicio de sesión', responses: { '200': { description: 'Token JWT y usuario' } } } },
      '/progress/route': { get: { summary: 'Ruta y progreso del estudiante', security: [{ bearerAuth: [] }] } },
      '/progress/level/{id}/challenges': { get: { summary: 'Retos de un nivel', security: [{ bearerAuth: [] }] } },
      '/teacher/summary': { get: { summary: 'Resumen docente', security: [{ bearerAuth: [] }] } },
      '/teacher/student/{id}': { get: { summary: 'Informe detallado de un estudiante', security: [{ bearerAuth: [] }] } }
    }
  });
});

const distPath = path.join(__dirname, '..', 'Frontend', 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.use((err, req, res, next) => {
  console.error(err);
  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600
    ? err.status
    : 500;
  res.status(status).json({
    error: status === 500 ? 'Error interno del servidor' : err.message
  });
});



const PORT = process.env.PORT || 4000;
const HOST = process.env.HOST || '0.0.0.0';

db.initialize()
  .then(() => {
    app.listen(PORT, HOST, () => {
      console.log(`Ludex backend escuchando en http://${HOST}:${PORT}`);
    });
  })
  .catch(async (error) => {
    console.error('No se pudo iniciar la base de datos PostgreSQL:', error);
    await db.close();
    process.exitCode = 1;
  });
