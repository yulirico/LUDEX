require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('./db');
const educationalContent = require('./data/educational-content.json');

async function upsertUser(username, fullName, role, group, password) {
  const hash = bcrypt.hashSync(password, 10);
  const info = await db.prepare(`
    INSERT INTO users (username, password_hash, full_name, role, group_name)
    VALUES (?,?,?,?,?)
    ON CONFLICT (username) DO UPDATE SET
      password_hash = EXCLUDED.password_hash,
      full_name = EXCLUDED.full_name,
      role = EXCLUDED.role,
      group_name = EXCLUDED.group_name
    RETURNING id
  `).run(username, hash, fullName, role, group || null);
  return info.lastInsertRowid;
}

async function main() {
  const isProduction = process.env.NODE_ENV === 'production';
  const adminPassword = process.env.ADMIN_PASSWORD;
  const demoPassword = process.env.DEMO_PASSWORD;

  if (typeof adminPassword !== 'string' || adminPassword.length < 12) {
    throw new Error('Configura ADMIN_PASSWORD con al menos 12 caracteres antes de ejecutar el seed.');
  }
  if (!isProduction && (typeof demoPassword !== 'string' || demoPassword.length < 8)) {
    throw new Error('En desarrollo, configura DEMO_PASSWORD con al menos 8 caracteres para las cuentas de prueba.');
  }

  await db.initialize();

  // La cuenta administrativa siempre usa una contraseña definida por el entorno.
  await upsertUser('admin', 'Administrador Ludex', 'admin', null, adminPassword);

  // Las cuentas de demostración solo se crean fuera de producción.
  if (!isProduction) {
    await upsertUser('docente.6a', 'Maria Castillo', 'teacher', '6-A', demoPassword);
    await upsertUser('ana.martinez', 'Ana Martínez', 'student', '6-A', demoPassword);
    await upsertUser('luis.torres', 'Luis Torres', 'student', '6-A', demoPassword);
  }

// --- módulos educativos ---
const games = [
  { id: 'chess', name: 'Ajedrez' },
  { id: 'domino', name: 'Dominó' },
  { id: 'math', name: 'Matemáticas' },
  { id: 'logic', name: 'Lógica y razonamiento' },
  { id: 'statistics', name: 'Estadística y probabilidad' },
  { id: 'science', name: 'Ciencias' },
  { id: 'culture', name: 'Cultura general' }
];

const insertGame = db.prepare(`
  INSERT INTO games (id, name)
  VALUES (?, ?)
  ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name
`);

await Promise.all(
  games.map(game => insertGame.run(game.id, game.name))
);
// --- niveles de ajedrez ---
const chessLevels = [
  {
    id: 'chess-1', order_index: 1, title: 'Nivel 1: El peón y la torre',
    lesson_title: 'El peón avanza y la torre domina líneas rectas',
    lesson_body: 'El peón se mueve una casilla hacia adelante (dos en su primer movimiento) y captura en diagonal. La torre se mueve en línea recta, tantas casillas como quiera, mientras no haya piezas en el camino.',
    math_connection: 'Desde el centro del tablero, una torre puede llegar hasta 14 casillas distintas en un solo movimiento. Cuenta cuántas casillas domina desde una esquina.'
  },
  {
    id: 'chess-2', order_index: 2, title: 'Nivel 2: El caballo',
    lesson_title: 'El caballo se mueve en forma de L',
    lesson_body: 'Salta dos casillas en línea recta y una hacia un lado. Es la única pieza que puede saltar sobre otras piezas.',
    math_connection: 'Desde el centro del tablero el caballo puede llegar a 8 casillas distintas. Desde una esquina, ¿a cuántas llega? Compara los dos resultados.'
  },
  {
    id: 'chess-3', order_index: 3, title: 'Nivel 3: El alfil y la diagonal',
    lesson_title: 'Los alfiles recorren diagonales',
    lesson_body: 'Cada alfil se mueve por diagonales del mismo color. Observa que puede recorrer muchas casillas, pero nunca cambia de color.',
    math_connection: 'Cuenta el recorrido de una diagonal y compara cuántas casillas hay a cada lado.'
  },
  {
    id: 'chess-4', order_index: 4, title: 'Nivel 4: La reina controla el tablero',
    lesson_title: 'La reina combina torre y alfil',
    lesson_body: 'La reina se mueve en líneas rectas y diagonales. Es la pieza más versátil: debe protegerse y evitar posiciones peligrosas.',
    math_connection: 'Clasifica las casillas que domina la reina en filas, columnas y diagonales.'
  },
  {
    id: 'chess-5', order_index: 5, title: 'Nivel 5: Jaque y jaque mate',
    lesson_title: 'Protege al rey y detecta amenazas',
    lesson_body: 'Hay jaque cuando el rey está amenazado. El jaque mate ocurre si no existe una jugada para escapar.',
    math_connection: 'Busca todas las respuestas posibles al jaque y descarta las que no protegen al rey.'
  }
];
const insLevel = db.prepare(`INSERT INTO levels
  (id, game_id, order_index, title, lesson_title, lesson_body, math_connection)
  VALUES (?,'chess',?,?,?,?,?)
  ON CONFLICT DO NOTHING`);
await Promise.all(chessLevels.map(l => insLevel.run(
  l.id, l.order_index, l.title, l.lesson_title, l.lesson_body, l.math_connection
)));

// --- niveles de dominó ---
const dominoLevels = [
  {
    id: 'domino-1', order_index: 1, title: 'Nivel 1: Encajar fichas',
    lesson_title: 'Cada ficha tiene dos mitades con puntos del 0 al 6',
    lesson_body: 'Para jugar una ficha, uno de sus lados debe tener el mismo número que un extremo abierto de la mesa. Si no tienes una ficha que encaje, pasas el turno.',
    math_connection: 'Antes de jugar una ficha, suma los puntos de sus dos lados. Esa suma te ayuda a decidir qué ficha te conviene más soltar primero.'
  },
  {
    id: 'domino-2', order_index: 2, title: 'Nivel 2: Dobles y extremos',
    lesson_title: 'Las fichas dobles necesitan una estrategia',
    lesson_body: 'Una ficha doble puede bloquear o abrir nuevos caminos. Antes de jugarla, observa ambos extremos de la mesa.',
    math_connection: 'Compara pares de fichas y calcula qué cantidad aparece con mayor frecuencia.'
  },
  {
    id: 'domino-3', order_index: 3, title: 'Nivel 3: Sumas iguales',
    lesson_title: 'Agrupa fichas por el total de puntos',
    lesson_body: 'Clasificar las fichas según la suma de sus extremos ayuda a planificar jugadas y descubrir patrones.',
    math_connection: 'Ordena fichas por suma: 3, 4, 5, 6 y observa cuáles números se repiten.'
  },
  {
    id: 'domino-4', order_index: 4, title: 'Nivel 4: Secuencias y memoria',
    lesson_title: 'Recuerda qué números ya fueron usados',
    lesson_body: 'Mantener una pequeña lista mental de los números disponibles permite anticipar qué movimientos quedan.',
    math_connection: 'Cuenta cuántas fichas contienen un número determinado y resta las que ya se conocen.'
  }
];
const insLevelD = db.prepare(`INSERT INTO levels
  (id, game_id, order_index, title, lesson_title, lesson_body, math_connection)
  VALUES (?,'domino',?,?,?,?,?)
  ON CONFLICT DO NOTHING`);
await Promise.all(dominoLevels.map(l => insLevelD.run(
  l.id, l.order_index, l.title, l.lesson_title, l.lesson_body, l.math_connection
)));


// --- niveles de los nuevos módulos educativos ---
const newModuleLevels = [
  // MATEMÁTICAS
  {
    id: 'math-1', game_id: 'math', order_index: 1,
    title: 'Nivel 1: Exploradores de los números',
    lesson_title: 'Operaciones y propiedades numéricas',
    lesson_body: 'Repasa sumas, restas, multiplicaciones, divisiones y el valor posicional de los números.',
    math_connection: 'Resuelve operaciones y compara diferentes estrategias para obtener el mismo resultado.'
  },
  {
    id: 'math-2', game_id: 'math', order_index: 2,
    title: 'Nivel 2: Desafíos matemáticos',
    lesson_title: 'Fracciones, porcentajes y problemas',
    lesson_body: 'Aprende a interpretar fracciones, calcular porcentajes y resolver situaciones de la vida cotidiana.',
    math_connection: 'Relaciona cantidades, representa partes de un total y calcula cambios porcentuales.'
  },
  {
    id: 'math-3', game_id: 'math', order_index: 3,
    title: 'Nivel 3: Maestros del razonamiento numérico',
    lesson_title: 'Problemas de varios pasos',
    lesson_body: 'Combina operaciones y analiza problemas que requieren organizar información antes de resolver.',
    math_connection: 'Selecciona operaciones, establece relaciones y comprueba tus resultados.'
  },

  // LÓGICA Y RAZONAMIENTO
  {
    id: 'logic-1', game_id: 'logic', order_index: 1,
    title: 'Nivel 1: Detectives de patrones',
    lesson_title: 'Secuencias y relaciones',
    lesson_body: 'Identifica patrones en números, figuras y palabras. Descubre qué elemento continúa una secuencia.',
    math_connection: 'Observa cambios, encuentra reglas y predice los siguientes elementos.'
  },
  {
    id: 'logic-2', game_id: 'logic', order_index: 2,
    title: 'Nivel 2: Pensamiento estratégico',
    lesson_title: 'Deducción y resolución de problemas',
    lesson_body: 'Utiliza pistas, compara posibilidades y descarta opciones para encontrar soluciones.',
    math_connection: 'Organiza información y aplica razonamiento paso a paso.'
  },
  {
    id: 'logic-3', game_id: 'logic', order_index: 3,
    title: 'Nivel 3: Maestros de la lógica',
    lesson_title: 'Problemas de razonamiento avanzado',
    lesson_body: 'Resuelve situaciones que combinan varias condiciones y requieren analizar diferentes posibilidades.',
    math_connection: 'Construye argumentos, identifica contradicciones y justifica conclusiones.'
  },

  // ESTADÍSTICA Y PROBABILIDAD
  {
    id: 'statistics-1', game_id: 'statistics', order_index: 1,
    title: 'Nivel 1: Exploradores de datos',
    lesson_title: 'Tablas, datos y gráficos',
    lesson_body: 'Aprende a organizar información en tablas y reconocer datos en gráficos de barras.',
    math_connection: 'Cuenta frecuencias y compara cantidades representadas visualmente.'
  },
  {
    id: 'statistics-2', game_id: 'statistics', order_index: 2,
    title: 'Nivel 2: Analistas de información',
    lesson_title: 'Promedio, mediana y moda',
    lesson_body: 'Conoce medidas estadísticas que permiten resumir y comprender conjuntos de datos.',
    math_connection: 'Ordena datos, calcula promedios e identifica valores frecuentes y centrales.'
  },
  {
    id: 'statistics-3', game_id: 'statistics', order_index: 3,
    title: 'Nivel 3: Expertos en probabilidad',
    lesson_title: 'Azar y eventos posibles',
    lesson_body: 'Analiza experimentos aleatorios, compara posibilidades y calcula probabilidades sencillas.',
    math_connection: 'Relaciona casos favorables con el total de resultados posibles.'
  },

  // CIENCIAS
  {
    id: 'science-1', game_id: 'science', order_index: 1,
    title: 'Nivel 1: Exploradores de la naturaleza',
    lesson_title: 'Seres vivos y ecosistemas',
    lesson_body: 'Descubre las características de los seres vivos, sus necesidades y las relaciones en los ecosistemas.',
    math_connection: 'Clasifica organismos, compara características y reconoce relaciones entre poblaciones.'
  },
  {
    id: 'science-2', game_id: 'science', order_index: 2,
    title: 'Nivel 2: Laboratorio del conocimiento',
    lesson_title: 'Materia, energía y cambios',
    lesson_body: 'Estudia los estados de la materia, sus transformaciones y algunas formas de energía.',
    math_connection: 'Compara mediciones, identifica cambios y analiza resultados de experimentos.'
  },
  {
    id: 'science-3', game_id: 'science', order_index: 3,
    title: 'Nivel 3: Investigadores científicos',
    lesson_title: 'Análisis y explicación de fenómenos',
    lesson_body: 'Interpreta situaciones científicas, plantea explicaciones y relaciona causas con consecuencias.',
    math_connection: 'Analiza datos experimentales y utiliza evidencias para justificar conclusiones.'
  },

  // CULTURA GENERAL
  {
    id: 'culture-1', game_id: 'culture', order_index: 1,
    title: 'Nivel 1: Vuelta al mundo',
    lesson_title: 'Geografía y conocimiento del mundo',
    lesson_body: 'Reconoce continentes, océanos, países y características de diferentes regiones.',
    math_connection: 'Compara distancias, ubicaciones y datos geográficos.'
  },
  {
    id: 'culture-2', game_id: 'culture', order_index: 2,
    title: 'Nivel 2: Viajeros de la historia',
    lesson_title: 'Historia y sociedad',
    lesson_body: 'Conoce acontecimientos históricos, personajes y transformaciones de las sociedades.',
    math_connection: 'Ordena acontecimientos cronológicamente y compara períodos históricos.'
  },
  {
    id: 'culture-3', game_id: 'culture', order_index: 3,
    title: 'Nivel 3: Ciudadanos del conocimiento',
    lesson_title: 'Cultura, tecnología y actualidad',
    lesson_body: 'Relaciona conocimientos de diferentes áreas y analiza situaciones del mundo actual.',
    math_connection: 'Interpreta información, compara datos y establece relaciones entre acontecimientos.'
  }
];

const insertNewLevel = db.prepare(`
  INSERT INTO levels
    (id, game_id, order_index, title, lesson_title, lesson_body, math_connection)
  VALUES (?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT (id) DO NOTHING
`);

await Promise.all(newModuleLevels.map(level =>
  insertNewLevel.run(
    level.id,
    level.game_id,
    level.order_index,
    level.title,
    level.lesson_title,
    level.lesson_body,
    level.math_connection
  )
));


// --- retos (challenge stage) ---
const challenges = [
  {
    id: 'ch-chess-1-1', level_id: 'chess-1', order_index: 1, topic: 'Lógica · Conteo',
    prompt: 'Una torre está en la esquina a1 de un tablero vacío de 8x8. ¿En cuántas casillas distintas se puede mover en un solo turno?',
    options: JSON.stringify(['7', '14', '8', '21']), correct_index: 1,
    explanation: 'Desde a1 puede recorrer las 7 casillas de su columna y las 7 de su fila: 7 + 7 = 14.',
    hint: 'Cuenta por separado la fila y la columna, luego suma.', points: 20
  },
  {
    id: 'ch-chess-1-2', level_id: 'chess-1', order_index: 2, topic: 'Matemáticas · Suma',
    prompt: 'Si un peón blanco avanza 2 casillas en su primer turno y luego 1 casilla más, ¿cuántas casillas avanzó en total?',
    options: JSON.stringify(['2', '3', '4', '1']), correct_index: 1,
    explanation: '2 casillas en el primer movimiento más 1 casilla después: 2 + 1 = 3.',
    hint: 'Suma los dos movimientos.', points: 15
  },
  {
    id: 'ch-chess-2-1', level_id: 'chess-2', order_index: 1, topic: 'Lógica · Conteo',
    prompt: 'Un caballo está en el centro de un tablero vacío. ¿A cuántas casillas distintas puede saltar?',
    options: JSON.stringify(['6', '8', '4', '10']), correct_index: 1,
    explanation: 'Desde el centro, el caballo tiene las 8 combinaciones de la forma en L disponibles.',
    hint: 'Dibuja las 8 formas de "2 y 1" alrededor del caballo.', points: 20
  },
  {
    id: 'ch-domino-1-1', level_id: 'domino-1', order_index: 1, topic: 'Estadística y probabilidad',
    prompt: 'Un dominó doble-seis tiene 28 fichas en total. Si sacas una ficha al azar, ¿cuál es la probabilidad de que sea un doble (mismo número en ambos lados)?',
    options: JSON.stringify(['1/2', '1/4', '1/7', '7/14']), correct_index: 1,
    explanation: 'Hay 7 fichas dobles (0-0 a 6-6) de 28 en total: 7/28 se simplifica a 1/4.',
    hint: 'Cuenta cuántas fichas dobles hay en total (del 0-0 al 6-6).', points: 25
  },
  {
    id: 'ch-domino-1-2', level_id: 'domino-1', order_index: 2, topic: 'Matemáticas · Suma',
    prompt: 'Tienes la ficha [6|2]. Un extremo de la mesa muestra un 2. ¿Cuánto suman los dos lados de tu ficha?',
    options: JSON.stringify(['6', '8', '4', '12']), correct_index: 1,
    explanation: '6 + 2 = 8.',
    hint: 'Suma los dos números de la ficha.', points: 15
  },
  {
    id: 'ch-chess-3-1', level_id: 'chess-3', order_index: 1, topic: 'Geometría · Diagonales',
    prompt: 'Un alfil blanco está en c1. ¿A qué tipo de casillas puede llegar?',
    options: JSON.stringify(['Solo columnas', 'Solo diagonales negras', 'Solo diagonales claras', 'Filas y columnas']), correct_index: 2,
    explanation: 'Desde c1 el alfil permanece en las diagonales de casillas claras del tablero.',
    hint: 'Una diagonal avanza una columna y una fila a la vez.', points: 20
  },
  {
    id: 'ch-chess-3-2', level_id: 'chess-3', order_index: 2, topic: 'Patrones',
    prompt: '¿Qué ocurre si un alfil comienza en una casilla oscura?',
    options: JSON.stringify(['Cambia de color', 'Solo se mueve verticalmente', 'Siempre permanece en casillas oscuras', 'Pierde su movimiento']), correct_index: 2,
    explanation: 'Cada movimiento diagonal mantiene al alfil en casillas del mismo color.',
    hint: 'Un movimiento diagonal no cambia la paridad de fila y columna a la vez.', points: 15
  },
  {
    id: 'ch-chess-4-1', level_id: 'chess-4', order_index: 1, topic: 'Lógica · Movimiento',
    prompt: '¿Qué movimientos puede hacer una reina en una casilla despejada?',
    options: JSON.stringify(['Solo rectos', 'Solo diagonales', 'Rectos y diagonales', 'Solo forma de L']), correct_index: 2,
    explanation: 'La reina combina los movimientos de torre y alfil.',
    hint: 'La reina representa dos piezas fundamentales combinadas.', points: 20
  },
  {
    id: 'ch-chess-5-1', level_id: 'chess-5', order_index: 1, topic: 'Resolución de problemas',
    prompt: 'El rey está en jaque y puede mover a una casilla segura. ¿Qué tipo de respuesta es?',
    options: JSON.stringify(['Captura de rey', 'Jaque mate', 'Salida del jaque', 'Tablas automáticas']), correct_index: 2,
    explanation: 'Mover el rey a una casilla segura es una forma válida de salir del jaque.',
    hint: 'Primero verifica si existe una casilla segura.', points: 25
  },
  {
    id: 'ch-chess-5-2', level_id: 'chess-5', order_index: 2, topic: 'Lógica · Mate',
    prompt: 'Un rey está amenazado y no tiene ninguna casilla segura ni puede ser protegido. ¿Qué ocurrió?',
    options: JSON.stringify(['Jaque mate', 'Solo jaque', 'Empate por repetición', 'Movimiento inválido']), correct_index: 0,
    explanation: 'Cuando no existe defensa posible, la posición es jaque mate.',
    hint: 'Busca mover, capturar o bloquear la amenaza.', points: 25
  },
    // --- AJEDREZ: DESAFÍOS ADICIONALES ---
  {
    id: 'ch-chess-5-3',
    level_id: 'chess-5',
    order_index: 3,
    topic: 'Ajedrez · Jaque mate',
    prompt: '¿Qué significa que un jugador esté en jaque mate?',
    options: JSON.stringify([
      'Que su rey está amenazado y no existe ningún movimiento legal para evitar la captura',
      'Que perdió una torre',
      'Que su reina está en peligro',
      'Que debe pasar su turno'
    ]),
    correct_index: 0,
    explanation: 'El jaque mate ocurre cuando el rey está amenazado y no hay ninguna jugada legal que elimine esa amenaza.',
    hint: 'Piensa en la situación en la que el rey está en jaque y no puede escapar.',
    points: 35,
    difficulty: 'advanced'
  },
  {
    id: 'ch-chess-5-4',
    level_id: 'chess-5',
    order_index: 4,
    topic: 'Ajedrez · Estrategia',
    prompt: 'Si tu rey está en jaque, ¿cuál de estas acciones es legal?',
    options: JSON.stringify([
      'Ignorar el jaque y mover un peón cualquiera',
      'Mover el rey a una casilla segura, bloquear el ataque o capturar la pieza atacante',
      'Mover dos piezas al mismo tiempo',
      'Dejar el rey amenazado para proteger la reina'
    ]),
    correct_index: 1,
    explanation: 'Cuando el rey está en jaque, debes eliminar la amenaza: moverlo a una casilla segura, bloquear el ataque si es posible o capturar la pieza atacante.',
    hint: 'Debes resolver la amenaza al rey antes de realizar cualquier otra jugada.',
    points: 40,
    difficulty: 'advanced'
  },
  {
    id: 'ch-domino-2-1', level_id: 'domino-2', order_index: 1, topic: 'Lógica · Estrategia',
    prompt: 'En la mesa hay extremos abiertos con 3 y 6. ¿Qué ficha encaja en ambos extremos?',
    options: JSON.stringify(['[3|6]', '[1|4]', '[5|5]', '[0|2]']), correct_index: 0,
    explanation: 'La ficha [3|6] puede colocar cualquier lado frente al extremo correspondiente.',
    hint: 'Los dos números deben coincidir con los extremos.', points: 20
  },
  {
    id: 'ch-domino-2-2', level_id: 'domino-2', order_index: 2, topic: 'Conteo',
    prompt: '¿Cuántas fichas dobles existen en el dominó doble-seis?',
    options: JSON.stringify(['6', '7', '8', '14']), correct_index: 1,
    explanation: 'Los dobles van desde [0|0] hasta [6|6]: siete fichas.',
    hint: 'Cuenta los números del 0 al 6.', points: 15
  },
  {
    id: 'ch-domino-3-1', level_id: 'domino-3', order_index: 1, topic: 'Matemáticas · Suma',
    prompt: '¿Qué fichas tienen una suma de 6?',
    options: JSON.stringify(['[0|6] y [1|5]', '[0|5] y [1|4]', '[2|2] y [0|7]', '[3|4] y [1|6]']), correct_index: 0,
    explanation: '[0|6] suma 6 y [1|5] suma 6.',
    hint: 'Busca parejas de números cuyo resultado sea 6.', points: 20
  },
  {
    id: 'ch-domino-3-2', level_id: 'domino-3', order_index: 2, topic: 'Patrones numéricos',
    prompt: 'Las fichas [2|3], [1|4] y [0|5] tienen algo en común. ¿Qué es?',
    options: JSON.stringify(['Todas suman 5', 'Todas tienen un doble', 'Todas tienen un 0', 'Todas suman 12']), correct_index: 0,
    explanation: 'Las tres fichas tienen una suma total de 5.',
    hint: 'Suma los dos lados de cada ficha.', points: 15
  },
  {
    id: 'ch-domino-4-1', level_id: 'domino-4', order_index: 1, topic: 'Memoria · Conteo',
    prompt: 'En un doble-seis hay siete fichas que contienen el número 0. Si ya jugaste [0|0] y [0|3], ¿cuántas podrían quedar?',
    options: JSON.stringify(['7', '5', '3', '4']), correct_index: 1,
    explanation: 'Ya se jugaron dos fichas con 0, por lo que quedan cinco de las siete.',
    hint: 'Resta las fichas ya usadas a las siete fichas que contienen ese número.', points: 20
  },
  {
    id: 'ch-domino-4-2', level_id: 'domino-4', order_index: 2, topic: 'Probabilidad',
    prompt: 'Quedan 10 fichas boca abajo. Tres contienen el número 4. ¿Cuál es la probabilidad de sacar una?',
    options: JSON.stringify(['3/10', '1/4', '7/10', '4/3']), correct_index: 0,
    explanation: 'Tres casos favorables entre diez posibles: 3/10.',
    hint: 'Probabilidad = casos favorables divididos entre casos posibles.', points: 25
  },
    // --- DOMINÓ: DESAFÍOS ADICIONALES ---
  {
    id: 'ch-domino-4-3',
    level_id: 'domino-4',
    order_index: 3,
    topic: 'Dominó · Secuencias',
    prompt: 'Observa la secuencia de fichas: [1|2], [2|3], [3|4], [4|5]. ¿Cuál debería ser la siguiente ficha siguiendo el patrón?',
    options: JSON.stringify([
      '[4|6]',
      '[5|6]',
      '[5|5]',
      '[6|7]'
    ]),
    correct_index: 1,
    explanation: 'En cada ficha, ambos números aumentan una unidad respecto a la ficha anterior. Por eso sigue [5|6].',
    hint: 'Observa cómo cambia el primer y el segundo número en cada ficha.',
    points: 35,
    difficulty: 'advanced'
  },
  {
    id: 'ch-domino-4-4',
    level_id: 'domino-4',
    order_index: 4,
    topic: 'Dominó · Razonamiento estratégico',
    prompt: 'En una partida, un extremo de la cadena muestra 3 y el otro muestra 5. ¿Qué ficha permite jugar en cualquiera de los dos extremos?',
    options: JSON.stringify([
      '[2|4]',
      '[3|5]',
      '[1|6]',
      '[4|6]'
    ]),
    correct_index: 1,
    explanation: 'La ficha [3|5] tiene los dos números que aparecen en los extremos, así que puede colocarse en cualquiera de ellos.',
    hint: 'Busca una ficha que contenga tanto el 3 como el 5.',
    points: 40,
    difficulty: 'advanced'
  },
    // --- MATEMÁTICAS: NIVEL BÁSICO ---
  {
    id: 'ch-math-1-1',
    level_id: 'math-1',
    order_index: 1,
    topic: 'Matemáticas · Operaciones',
    prompt: 'En una biblioteca hay 125 libros de cuentos y 87 de ciencias. ¿Cuántos libros hay en total?',
    options: JSON.stringify(['202', '212', '222', '200']),
    correct_index: 1,
    explanation: '125 + 87 = 212 libros.',
    hint: 'Suma primero las decenas y unidades, y luego las centenas.',
    points: 15,
    difficulty: 'basic'
  },
  {
    id: 'ch-math-1-2',
    level_id: 'math-1',
    order_index: 2,
    topic: 'Matemáticas · Multiplicación',
    prompt: 'Una caja contiene 8 lápices. Si hay 6 cajas iguales, ¿cuántos lápices hay?',
    options: JSON.stringify(['42', '46', '48', '54']),
    correct_index: 2,
    explanation: '8 × 6 = 48 lápices.',
    hint: 'Multiplica la cantidad de lápices por caja por el número de cajas.',
    points: 15,
    difficulty: 'basic'
  },
  {
    id: 'ch-math-1-3',
    level_id: 'math-1',
    order_index: 3,
    topic: 'Matemáticas · División',
    prompt: 'Se reparten 72 cuadernos en partes iguales entre 9 estudiantes. ¿Cuántos recibe cada uno?',
    options: JSON.stringify(['7', '8', '9', '6']),
    correct_index: 1,
    explanation: '72 ÷ 9 = 8 cuadernos para cada estudiante.',
    hint: 'Piensa qué número multiplicado por 9 da 72.',
    points: 20,
    difficulty: 'basic'
  },

  // --- MATEMÁTICAS: NIVEL INTERMEDIO ---
  {
    id: 'ch-math-2-1',
    level_id: 'math-2',
    order_index: 1,
    topic: 'Matemáticas · Fracciones',
    prompt: 'Una pizza se divide en 8 partes iguales. Si Karla come 3 partes, ¿qué fracción de la pizza queda?',
    options: JSON.stringify(['3/8', '5/8', '6/8', '1/8']),
    correct_index: 1,
    explanation: 'Quedan 8 - 3 = 5 partes de las 8 originales: 5/8.',
    hint: 'Resta las partes que se comieron al total de partes.',
    points: 25,
    difficulty: 'intermediate'
  },
  {
    id: 'ch-math-2-2',
    level_id: 'math-2',
    order_index: 2,
    topic: 'Matemáticas · Porcentajes',
    prompt: 'Una mochila cuesta $80.000 y tiene un descuento del 25 %. ¿Cuánto dinero descuentan?',
    options: JSON.stringify(['$10.000', '$15.000', '$20.000', '$25.000']),
    correct_index: 2,
    explanation: 'El 25 % de 80.000 es 80.000 × 0,25 = 20.000.',
    hint: 'El 25 % equivale a la cuarta parte del precio.',
    points: 25,
    difficulty: 'intermediate'
  },
  {
    id: 'ch-math-2-3',
    level_id: 'math-2',
    order_index: 3,
    topic: 'Matemáticas · Proporciones',
    prompt: 'Si 3 cuadernos cuestan $12.000, ¿cuánto cuestan 5 cuadernos al mismo precio por unidad?',
    options: JSON.stringify(['$15.000', '$18.000', '$20.000', '$24.000']),
    correct_index: 2,
    explanation: 'Cada cuaderno cuesta $4.000. Entonces 5 × 4.000 = $20.000.',
    hint: 'Primero encuentra el precio de un solo cuaderno.',
    points: 25,
    difficulty: 'intermediate'
  },
  {
    id: 'ch-math-2-4',
    level_id: 'math-2',
    order_index: 4,
    topic: 'Matemáticas · Operaciones combinadas',
    prompt: 'Una estudiante compra 4 paquetes con 6 marcadores cada uno y regala 5 marcadores. ¿Cuántos le quedan?',
    options: JSON.stringify(['19', '20', '21', '24']),
    correct_index: 0,
    explanation: 'Primero 4 × 6 = 24. Después 24 - 5 = 19.',
    hint: 'Multiplica primero y después resta los marcadores regalados.',
    points: 30,
    difficulty: 'intermediate'
  },

  // --- MATEMÁTICAS: NIVEL AVANZADO ---
  {
    id: 'ch-math-3-1',
    level_id: 'math-3',
    order_index: 1,
    topic: 'Matemáticas · Problemas de varios pasos',
    prompt: 'Un colegio compra 12 cajas con 24 libros cada una. Luego reparte 96 libros entre varios salones. ¿Cuántos libros quedan?',
    options: JSON.stringify(['182', '192', '198', '288']),
    correct_index: 1,
    explanation: '12 × 24 = 288. Luego 288 - 96 = 192 libros.',
    hint: 'Calcula primero cuántos libros compraron en total.',
    points: 35,
    difficulty: 'advanced'
  },
  {
    id: 'ch-math-3-2',
    level_id: 'math-3',
    order_index: 2,
    topic: 'Matemáticas · Razonamiento numérico',
    prompt: 'Un número se multiplica por 3, luego se le suman 12 y el resultado es 45. ¿Cuál era el número inicial?',
    options: JSON.stringify(['9', '11', '13', '15']),
    correct_index: 1,
    explanation: '45 - 12 = 33. Después 33 ÷ 3 = 11.',
    hint: 'Deshaz las operaciones en orden inverso: primero resta 12 y luego divide entre 3.',
    points: 35,
    difficulty: 'advanced'
  },
  {
    id: 'ch-math-3-3',
    level_id: 'math-3',
    order_index: 3,
    topic: 'Matemáticas · Geometría',
    prompt: 'Un terreno rectangular tiene 18 metros de largo y 12 metros de ancho. Si se quiere colocar una cerca alrededor de todo el terreno, ¿cuántos metros de cerca se necesitan?',
    options: JSON.stringify(['30 metros', '60 metros', '216 metros', '48 metros']),
    correct_index: 1,
    explanation: 'El perímetro es 18 + 12 + 18 + 12 = 60 metros.',
    hint: 'Para calcular el perímetro, suma los cuatro lados.',
    points: 40,
    difficulty: 'advanced'
  },
    // --- LÓGICA Y RAZONAMIENTO: NIVEL BÁSICO ---
  {
    id: 'ch-logic-1-1',
    level_id: 'logic-1',
    order_index: 1,
    topic: 'Lógica · Secuencias',
    prompt: 'Observa la secuencia: 3, 6, 9, 12, ¿qué número continúa?',
    options: JSON.stringify(['14', '15', '16', '18']),
    correct_index: 1,
    explanation: 'La secuencia aumenta de 3 en 3. Después de 12 sigue 15.',
    hint: 'Observa cuánto aumenta cada número respecto al anterior.',
    points: 15,
    difficulty: 'basic'
  },
  {
    id: 'ch-logic-1-2',
    level_id: 'logic-1',
    order_index: 2,
    topic: 'Lógica · Figuras',
    prompt: 'Una figura tiene 3 lados, otra tiene 4 y otra tiene 5. ¿Cuántos lados tendrá la siguiente si el patrón continúa?',
    options: JSON.stringify(['5', '6', '7', '8']),
    correct_index: 1,
    explanation: 'La cantidad de lados aumenta de uno en uno. La siguiente figura tendrá 6 lados.',
    hint: 'Cuenta cómo aumenta el número de lados.',
    points: 15,
    difficulty: 'basic'
  },
  {
    id: 'ch-logic-1-3',
    level_id: 'logic-1',
    order_index: 3,
    topic: 'Lógica · Deducción',
    prompt: 'Ana es más alta que Luis y Luis es más alto que Sara. ¿Quién es la persona más alta?',
    options: JSON.stringify(['Sara', 'Luis', 'Ana', 'No se puede saber']),
    correct_index: 2,
    explanation: 'Si Ana supera en altura a Luis y Luis supera a Sara, Ana es la más alta.',
    hint: 'Compara las alturas siguiendo el orden de las dos pistas.',
    points: 20,
    difficulty: 'basic'
  },

  // --- LÓGICA Y RAZONAMIENTO: NIVEL INTERMEDIO ---
  {
    id: 'ch-logic-2-1',
    level_id: 'logic-2',
    order_index: 1,
    topic: 'Lógica · Patrones numéricos',
    prompt: '¿Qué número continúa la secuencia: 2, 5, 11, 23, 47, ...?',
    options: JSON.stringify(['94', '95', '96', '97']),
    correct_index: 1,
    explanation: 'Cada número se multiplica por 2 y se le suma 1. Por eso 47 × 2 + 1 = 95.',
    hint: 'Prueba multiplicar cada número por 2 y después sumar 1.',
    points: 25,
    difficulty: 'intermediate'
  },
  {
    id: 'ch-logic-2-2',
    level_id: 'logic-2',
    order_index: 2,
    topic: 'Lógica · Razonamiento verbal',
    prompt: 'Todos los mamíferos respiran. Los delfines son mamíferos. ¿Qué podemos concluir?',
    options: JSON.stringify([
      'Los delfines no respiran',
      'Los delfines respiran',
      'Todos los animales son delfines',
      'Los delfines son peces'
    ]),
    correct_index: 1,
    explanation: 'Si todos los mamíferos respiran y los delfines son mamíferos, entonces los delfines respiran.',
    hint: 'Relaciona la característica de los mamíferos con los delfines.',
    points: 25,
    difficulty: 'intermediate'
  },
  {
    id: 'ch-logic-2-3',
    level_id: 'logic-2',
    order_index: 3,
    topic: 'Lógica · Problemas de razonamiento',
    prompt: 'Si 5 máquinas fabrican 5 juguetes en 5 minutos, ¿cuánto tardarán 10 máquinas en fabricar 10 juguetes al mismo ritmo?',
    options: JSON.stringify(['2 minutos', '5 minutos', '10 minutos', '15 minutos']),
    correct_index: 1,
    explanation: 'Cada máquina fabrica un juguete en 5 minutos. Diez máquinas pueden fabricar diez juguetes al mismo tiempo en 5 minutos.',
    hint: 'Piensa cuántos juguetes fabrica cada máquina durante esos 5 minutos.',
    points: 30,
    difficulty: 'intermediate'
  },
  {
    id: 'ch-logic-2-4',
    level_id: 'logic-2',
    order_index: 4,
    topic: 'Lógica · Secuencias de letras',
    prompt: '¿Qué letra continúa la secuencia: A, C, F, J, O, ...?',
    options: JSON.stringify(['S', 'T', 'U', 'V']),
    correct_index: 2,
    explanation: 'Los saltos aumentan: A a C son 2 posiciones, C a F son 3, F a J son 4 y J a O son 5. El siguiente salto es de 6 posiciones: U.',
    hint: 'Observa cuántas posiciones se avanza en el alfabeto cada vez.',
    points: 30,
    difficulty: 'intermediate'
  },

  // --- LÓGICA Y RAZONAMIENTO: NIVEL AVANZADO ---
  {
    id: 'ch-logic-3-1',
    level_id: 'logic-3',
    order_index: 1,
    topic: 'Lógica · Problemas con condiciones',
    prompt: 'En una carrera, Laura llegó antes que Pedro. Pedro llegó antes que Camila. Daniel llegó después de Camila. ¿Quién llegó en segundo lugar?',
    options: JSON.stringify(['Laura', 'Pedro', 'Camila', 'Daniel']),
    correct_index: 1,
    explanation: 'El orden de llegada fue Laura, Pedro, Camila y Daniel. Por lo tanto, Pedro llegó segundo.',
    hint: 'Organiza las cuatro personas según las pistas de llegada.',
    points: 35,
    difficulty: 'advanced'
  },
  {
    id: 'ch-logic-3-2',
    level_id: 'logic-3',
    order_index: 2,
    topic: 'Lógica · Deducción matemática',
    prompt: 'Piensa en un número. Al multiplicarlo por 2 y sumarle 10 se obtiene 34. ¿Cuál es el número?',
    options: JSON.stringify(['10', '11', '12', '14']),
    correct_index: 2,
    explanation: 'Primero restamos 10 a 34 y obtenemos 24. Después dividimos entre 2: 24 ÷ 2 = 12.',
    hint: 'Realiza las operaciones en orden inverso: resta 10 y luego divide entre 2.',
    points: 35,
    difficulty: 'advanced'
  },
  {
    id: 'ch-logic-3-3',
    level_id: 'logic-3',
    order_index: 3,
    topic: 'Lógica · Análisis de posibilidades',
    prompt: 'En una bolsa hay 3 bolas rojas, 2 azules y 1 verde. Sin mirar, ¿cuántas bolas debes sacar como mínimo para garantizar que tienes dos del mismo color?',
    options: JSON.stringify(['2', '3', '4', '5']),
    correct_index: 2,
    explanation: 'En el peor caso, las primeras tres bolas son de colores diferentes. La cuarta necesariamente repetirá uno de esos colores.',
    hint: 'Imagina que primero sacas una bola de cada color. ¿Qué ocurrirá con la cuarta?',
    points: 40,
    difficulty: 'advanced'
  },
    // --- ESTADÍSTICA: NIVEL BÁSICO ---
  {
    id: 'ch-statistics-1-1',
    level_id: 'statistics-1',
    order_index: 1,
    topic: 'Estadística · Lectura de datos',
    prompt: 'En un grupo, 8 estudiantes prefieren fútbol, 5 baloncesto y 7 voleibol. ¿Cuántos estudiantes participaron?',
    options: JSON.stringify(['18', '19', '20', '21']),
    correct_index: 2,
    explanation: 'Sumamos las cantidades: 8 + 5 + 7 = 20 estudiantes.',
    hint: 'Suma las tres cantidades.',
    points: 15,
    difficulty: 'basic'
  },
  {
    id: 'ch-statistics-1-2',
    level_id: 'statistics-1',
    order_index: 2,
    topic: 'Estadística · Frecuencia',
    prompt: 'En una encuesta, 12 estudiantes eligieron el color azul y 7 eligieron el rojo. ¿Cuál fue el color más elegido?',
    options: JSON.stringify(['Rojo', 'Azul', 'Ambos por igual', 'Ninguno']),
    correct_index: 1,
    explanation: 'El azul recibió 12 elecciones, mientras que el rojo recibió 7.',
    hint: 'Compara las dos cantidades.',
    points: 15,
    difficulty: 'basic'
  },
  {
    id: 'ch-statistics-1-3',
    level_id: 'statistics-1',
    order_index: 3,
    topic: 'Estadística · Gráficos',
    prompt: 'En un gráfico de barras, la barra de lectura llega a 15 y la de escritura a 9. ¿Cuál es la diferencia?',
    options: JSON.stringify(['4', '5', '6', '7']),
    correct_index: 2,
    explanation: 'La diferencia es 15 - 9 = 6.',
    hint: 'Resta la cantidad menor a la mayor.',
    points: 20,
    difficulty: 'basic'
  },

  // --- ESTADÍSTICA: NIVEL INTERMEDIO ---
  {
    id: 'ch-statistics-2-1',
    level_id: 'statistics-2',
    order_index: 1,
    topic: 'Estadística · Promedio',
    prompt: 'Las notas de un estudiante son 3, 4, 5 y 4. ¿Cuál es su promedio?',
    options: JSON.stringify(['3', '4', '4,5', '5']),
    correct_index: 1,
    explanation: 'Sumamos 3 + 4 + 5 + 4 = 16 y dividimos entre 4 notas: 16 ÷ 4 = 4.',
    hint: 'Suma todas las notas y divide el resultado entre la cantidad de notas.',
    points: 25,
    difficulty: 'intermediate'
  },
  {
    id: 'ch-statistics-2-2',
    level_id: 'statistics-2',
    order_index: 2,
    topic: 'Estadística · Mediana',
    prompt: '¿Cuál es la mediana de estos datos ordenados: 2, 4, 6, 8, 10?',
    options: JSON.stringify(['4', '5', '6', '8']),
    correct_index: 2,
    explanation: 'La mediana es el valor que queda en el centro. En esta lista es 6.',
    hint: 'Busca el número que queda exactamente en la mitad.',
    points: 25,
    difficulty: 'intermediate'
  },
  {
    id: 'ch-statistics-2-3',
    level_id: 'statistics-2',
    order_index: 3,
    topic: 'Estadística · Moda',
    prompt: 'En la lista 3, 5, 5, 6, 7, 5, 8, ¿cuál es la moda?',
    options: JSON.stringify(['3', '5', '6', '7']),
    correct_index: 1,
    explanation: 'La moda es el dato que más se repite. El número 5 aparece tres veces.',
    hint: 'Cuenta cuántas veces aparece cada número.',
    points: 25,
    difficulty: 'intermediate'
  },
  {
    id: 'ch-statistics-2-4',
    level_id: 'statistics-2',
    order_index: 4,
    topic: 'Estadística · Interpretación de datos',
    prompt: 'Una tienda vendió 10, 15, 20 y 15 cuadernos durante cuatro días. ¿Cuántos vendió en promedio por día?',
    options: JSON.stringify(['12', '15', '16', '20']),
    correct_index: 1,
    explanation: '10 + 15 + 20 + 15 = 60. Luego 60 ÷ 4 = 15 cuadernos.',
    hint: 'Calcula el total de ventas y divídelo entre los cuatro días.',
    points: 30,
    difficulty: 'intermediate'
  },

  // --- ESTADÍSTICA: NIVEL AVANZADO ---
  {
    id: 'ch-statistics-3-1',
    level_id: 'statistics-3',
    order_index: 1,
    topic: 'Probabilidad · Eventos',
    prompt: 'En una bolsa hay 4 bolas rojas, 3 azules y 3 verdes. ¿Cuál es la probabilidad de sacar una bola azul?',
    options: JSON.stringify(['3/10', '4/10', '3/7', '1/2']),
    correct_index: 0,
    explanation: 'Hay 3 bolas azules de un total de 10. La probabilidad es 3/10.',
    hint: 'Divide la cantidad de bolas azules entre el total de bolas.',
    points: 35,
    difficulty: 'advanced'
  },
  {
    id: 'ch-statistics-3-2',
    level_id: 'statistics-3',
    order_index: 2,
    topic: 'Probabilidad · Resultados posibles',
    prompt: 'Se lanza un dado de seis caras. ¿Cuál es la probabilidad de obtener un número par?',
    options: JSON.stringify(['1/6', '1/3', '1/2', '2/3']),
    correct_index: 2,
    explanation: 'Los resultados pares son 2, 4 y 6. Hay 3 resultados favorables de 6 posibles: 3/6 = 1/2.',
    hint: 'Identifica los números pares del dado y compáralos con los seis resultados posibles.',
    points: 35,
    difficulty: 'advanced'
  },
  {
    id: 'ch-statistics-3-3',
    level_id: 'statistics-3',
    order_index: 3,
    topic: 'Probabilidad · Análisis',
    prompt: 'Una ruleta tiene 8 partes iguales: 3 rojas, 2 azules y 3 amarillas. ¿Cuál es la probabilidad de que NO salga azul?',
    options: JSON.stringify(['2/8', '3/8', '5/8', '6/8']),
    correct_index: 2,
    explanation: 'Hay 6 partes que no son azules, de un total de 8. La probabilidad es 6/8 = 3/4.',
    hint: 'Cuenta todas las partes que no sean azules.',
    points: 40,
    difficulty: 'advanced'
  },
    // --- CIENCIAS: NIVEL BÁSICO ---
  {
    id: 'ch-science-1-1',
    level_id: 'science-1',
    order_index: 1,
    topic: 'Ciencias · Seres vivos',
    prompt: '¿Cuál de estas características comparten todos los seres vivos?',
    options: JSON.stringify([
      'Todos pueden volar',
      'Todos necesitan realizar funciones vitales',
      'Todos viven en el agua',
      'Todos producen su propio alimento'
    ]),
    correct_index: 1,
    explanation: 'Los seres vivos realizan funciones vitales como nutrición, relación y reproducción.',
    hint: 'Piensa en los procesos que permiten a un organismo vivir.',
    points: 15,
    difficulty: 'basic'
  },
  {
    id: 'ch-science-1-2',
    level_id: 'science-1',
    order_index: 2,
    topic: 'Ciencias · Ecosistemas',
    prompt: '¿Qué es un ecosistema?',
    options: JSON.stringify([
      'Un conjunto de seres vivos y el medio donde interactúan',
      'Un lugar donde solo viven animales',
      'Un grupo de rocas sin vida',
      'Un espacio donde no existe agua'
    ]),
    correct_index: 0,
    explanation: 'Un ecosistema está formado por los seres vivos, los elementos no vivos y las relaciones entre ellos.',
    hint: 'Recuerda que en un ecosistema interactúan organismos y elementos del ambiente.',
    points: 15,
    difficulty: 'basic'
  },
  {
    id: 'ch-science-1-3',
    level_id: 'science-1',
    order_index: 3,
    topic: 'Ciencias · Cadenas alimentarias',
    prompt: 'En una cadena alimentaria, ¿qué organismo suele producir su propio alimento mediante la fotosíntesis?',
    options: JSON.stringify([
      'El león',
      'El hongo',
      'La planta',
      'El conejo'
    ]),
    correct_index: 2,
    explanation: 'Las plantas son productores porque fabrican su alimento utilizando la energía de la luz solar.',
    hint: 'Piensa en los organismos que utilizan la luz del Sol para fabricar alimento.',
    points: 20,
    difficulty: 'basic'
  },

  // --- CIENCIAS: NIVEL INTERMEDIO ---
  {
    id: 'ch-science-2-1',
    level_id: 'science-2',
    order_index: 1,
    topic: 'Ciencias · Estados de la materia',
    prompt: '¿Qué cambio de estado ocurre cuando el agua líquida se convierte en vapor?',
    options: JSON.stringify([
      'Condensación',
      'Solidificación',
      'Evaporación',
      'Fusión'
    ]),
    correct_index: 2,
    explanation: 'La evaporación ocurre cuando un líquido pasa al estado gaseoso.',
    hint: 'Piensa en lo que sucede con un charco cuando recibe calor del Sol.',
    points: 25,
    difficulty: 'intermediate'
  },
  {
    id: 'ch-science-2-2',
    level_id: 'science-2',
    order_index: 2,
    topic: 'Ciencias · Energía',
    prompt: '¿Qué transformación de energía ocurre principalmente en un panel solar fotovoltaico?',
    options: JSON.stringify([
      'Energía eléctrica en energía química',
      'Energía luminosa en energía eléctrica',
      'Energía sonora en energía térmica',
      'Energía mecánica en energía nuclear'
    ]),
    correct_index: 1,
    explanation: 'Un panel fotovoltaico convierte la energía de la luz solar en energía eléctrica.',
    hint: 'Recuerda qué tipo de energía recibe el panel y cuál produce.',
    points: 25,
    difficulty: 'intermediate'
  },
  {
    id: 'ch-science-2-3',
    level_id: 'science-2',
    order_index: 3,
    topic: 'Ciencias · Fuerza y movimiento',
    prompt: '¿Qué fuerza hace que una pelota lanzada hacia arriba vuelva a caer al suelo?',
    options: JSON.stringify([
      'La fuerza magnética',
      'La electricidad',
      'La gravedad',
      'La fricción del aire únicamente'
    ]),
    correct_index: 2,
    explanation: 'La gravedad atrae los objetos hacia la Tierra y hace que la pelota vuelva a caer.',
    hint: 'Es la misma fuerza que mantiene nuestros pies sobre el suelo.',
    points: 25,
    difficulty: 'intermediate'
  },
  {
    id: 'ch-science-2-4',
    level_id: 'science-2',
    order_index: 4,
    topic: 'Ciencias · Sistema solar',
    prompt: '¿Por qué ocurren el día y la noche en la Tierra?',
    options: JSON.stringify([
      'Porque la Tierra gira sobre su propio eje',
      'Porque el Sol gira alrededor de la Tierra cada día',
      'Porque la Luna tapa el Sol todas las noches',
      'Porque la Tierra deja de moverse'
    ]),
    correct_index: 0,
    explanation: 'La rotación de la Tierra hace que diferentes regiones reciban luz solar o queden en la sombra.',
    hint: 'Piensa en el movimiento que realiza la Tierra aproximadamente cada 24 horas.',
    points: 30,
    difficulty: 'intermediate'
  },

  // --- CIENCIAS: NIVEL AVANZADO ---
  {
    id: 'ch-science-3-1',
    level_id: 'science-3',
    order_index: 1,
    topic: 'Ciencias · Equilibrio ecológico',
    prompt: 'En un ecosistema disminuye mucho la cantidad de ranas. Si las serpientes se alimentan principalmente de ellas, ¿qué podría ocurrir inicialmente con la población de serpientes?',
    options: JSON.stringify([
      'Podría disminuir por falta de alimento',
      'Aumentaría inmediatamente',
      'No tendría ninguna relación',
      'Todas se convertirían en herbívoras'
    ]),
    correct_index: 0,
    explanation: 'Al disminuir una fuente importante de alimento, las serpientes podrían tener menos recursos para sobrevivir y reproducirse.',
    hint: 'Relaciona la disponibilidad de alimento con la supervivencia de los consumidores.',
    points: 35,
    difficulty: 'advanced'
  },
  {
    id: 'ch-science-3-2',
    level_id: 'science-3',
    order_index: 2,
    topic: 'Ciencias · Método científico',
    prompt: 'Una estudiante quiere comprobar si la luz influye en el crecimiento de una planta. ¿Qué debería hacer para realizar una comparación adecuada?',
    options: JSON.stringify([
      'Cambiar al mismo tiempo la luz, el agua y el tipo de suelo',
      'Usar plantas similares y variar la luz mientras mantiene las demás condiciones iguales',
      'Regar una planta y dejar la otra sin agua',
      'Observar una sola planta durante un día'
    ]),
    correct_index: 1,
    explanation: 'Para estudiar el efecto de la luz, debe modificar esa variable y mantener las demás condiciones controladas.',
    hint: 'Para saber qué factor produce un cambio, evita modificar varios factores al mismo tiempo.',
    points: 35,
    difficulty: 'advanced'
  },
  {
    id: 'ch-science-3-3',
    level_id: 'science-3',
    order_index: 3,
    topic: 'Ciencias · Análisis de fenómenos',
    prompt: 'Dos objetos del mismo material tienen diferente masa, pero reciben la misma cantidad de calor. ¿Cuál afirmación es más adecuada si ambos experimentan el mismo aumento de temperatura?',
    options: JSON.stringify([
      'El objeto de mayor masa necesita más energía para lograr ese aumento',
      'El objeto de menor masa siempre necesita más energía',
      'La masa no tiene ninguna relación con el calor necesario',
      'Ambos necesariamente tienen temperaturas iniciales iguales'
    ]),
    correct_index: 0,
    explanation: 'Para un mismo material y el mismo aumento de temperatura, el objeto de mayor masa requiere más energía térmica.',
    hint: 'Relaciona la cantidad de materia con la energía necesaria para elevar su temperatura.',
    points: 40,
    difficulty: 'advanced'
  },
    // --- CULTURA GENERAL: NIVEL BÁSICO ---
  {
    id: 'ch-culture-1-1',
    level_id: 'culture-1',
    order_index: 1,
    topic: 'Cultura general · Geografía',
    prompt: '¿En qué continente se encuentra Colombia?',
    options: JSON.stringify(['Europa', 'Asia', 'América', 'África']),
    correct_index: 2,
    explanation: 'Colombia se encuentra en América del Sur, una región del continente americano.',
    hint: 'Piensa en la región del mundo donde están países como Brasil, Perú y Argentina.',
    points: 15,
    difficulty: 'basic'
  },
  {
    id: 'ch-culture-1-2',
    level_id: 'culture-1',
    order_index: 2,
    topic: 'Cultura general · Geografía',
    prompt: '¿Cuál es el océano más grande del planeta?',
    options: JSON.stringify(['Atlántico', 'Índico', 'Ártico', 'Pacífico']),
    correct_index: 3,
    explanation: 'El océano Pacífico es el más extenso de la Tierra.',
    hint: 'Es el océano que se encuentra entre América y Asia-Oceanía.',
    points: 15,
    difficulty: 'basic'
  },
  {
    id: 'ch-culture-1-3',
    level_id: 'culture-1',
    order_index: 3,
    topic: 'Cultura general · Símbolos patrios',
    prompt: '¿Cuántos colores tiene la bandera de Colombia?',
    options: JSON.stringify(['Dos', 'Tres', 'Cuatro', 'Cinco']),
    correct_index: 1,
    explanation: 'La bandera colombiana tiene tres colores: amarillo, azul y rojo.',
    hint: 'Recuerda los colores de la bandera nacional.',
    points: 20,
    difficulty: 'basic'
  },

  // --- CULTURA GENERAL: NIVEL INTERMEDIO ---
  {
    id: 'ch-culture-2-1',
    level_id: 'culture-2',
    order_index: 1,
    topic: 'Cultura general · Historia',
    prompt: '¿En qué año se declaró la independencia de Colombia el 20 de julio?',
    options: JSON.stringify(['1810', '1819', '1821', '1900']),
    correct_index: 0,
    explanation: 'El 20 de julio de 1810 se produjo el acontecimiento conocido como el inicio del proceso de independencia de Colombia.',
    hint: 'Es una fecha histórica que se conmemora cada 20 de julio.',
    points: 25,
    difficulty: 'intermediate'
  },
  {
    id: 'ch-culture-2-2',
    level_id: 'culture-2',
    order_index: 2,
    topic: 'Cultura general · Historia universal',
    prompt: '¿Qué civilización construyó las famosas pirámides de Guiza?',
    options: JSON.stringify(['Romana', 'Egipcia', 'Griega', 'Maya']),
    correct_index: 1,
    explanation: 'Las pirámides de Guiza fueron construidas en el antiguo Egipto.',
    hint: 'Piensa en una civilización relacionada con los faraones y el río Nilo.',
    points: 25,
    difficulty: 'intermediate'
  },
  {
    id: 'ch-culture-2-3',
    level_id: 'culture-2',
    order_index: 3,
    topic: 'Cultura general · Cultura colombiana',
    prompt: '¿En qué ciudad colombiana se celebra tradicionalmente el Carnaval de Barranquilla?',
    options: JSON.stringify(['Cartagena', 'Barranquilla', 'Medellín', 'Bucaramanga']),
    correct_index: 1,
    explanation: 'El Carnaval de Barranquilla se celebra en la ciudad de Barranquilla, en el Caribe colombiano.',
    hint: 'La respuesta está en el nombre de la celebración.',
    points: 25,
    difficulty: 'intermediate'
  },
  {
    id: 'ch-culture-2-4',
    level_id: 'culture-2',
    order_index: 4,
    topic: 'Cultura general · Inventos',
    prompt: '¿Qué invento permitió imprimir libros y textos en grandes cantidades en Europa durante el siglo XV?',
    options: JSON.stringify(['La brújula', 'La imprenta de tipos móviles', 'El telescopio', 'La máquina de vapor']),
    correct_index: 1,
    explanation: 'La imprenta de tipos móviles, asociada a Johannes Gutenberg, facilitó la reproducción de libros.',
    hint: 'Piensa en una máquina relacionada con la impresión de páginas.',
    points: 30,
    difficulty: 'intermediate'
  },

  // --- CULTURA GENERAL: NIVEL AVANZADO ---
  {
    id: 'ch-culture-3-1',
    level_id: 'culture-3',
    order_index: 1,
    topic: 'Cultura general · Geografía y sociedad',
    prompt: '¿Por qué se considera que la ubicación de Colombia es estratégica para el comercio marítimo?',
    options: JSON.stringify([
      'Porque tiene costas en el océano Pacífico y el mar Caribe',
      'Porque está rodeada completamente por el océano Atlántico',
      'Porque no tiene fronteras terrestres',
      'Porque se encuentra cerca del polo norte'
    ]),
    correct_index: 0,
    explanation: 'Colombia tiene costas en el mar Caribe y el océano Pacífico, lo que facilita conexiones marítimas con diferentes regiones.',
    hint: 'Recuerda los dos espacios marítimos que bañan las costas colombianas.',
    points: 35,
    difficulty: 'advanced'
  },
  {
    id: 'ch-culture-3-2',
    level_id: 'culture-3',
    order_index: 2,
    topic: 'Cultura general · Tecnología',
    prompt: '¿Cuál es la función principal de un sistema operativo en un computador?',
    options: JSON.stringify([
      'Aumentar físicamente el tamaño de la pantalla',
      'Administrar los recursos del computador y permitir ejecutar programas',
      'Reemplazar todos los componentes físicos',
      'Crear automáticamente conexión a internet sin hardware'
    ]),
    correct_index: 1,
    explanation: 'El sistema operativo administra el hardware, la memoria, los archivos y la ejecución de programas.',
    hint: 'Piensa en el software que permite que el computador funcione y gestione sus recursos.',
    points: 35,
    difficulty: 'advanced'
  },
  {
    id: 'ch-culture-3-3',
    level_id: 'culture-3',
    order_index: 3,
    topic: 'Cultura general · Pensamiento crítico',
    prompt: 'Encuentras una noticia sorprendente publicada en una página desconocida. ¿Qué deberías hacer antes de compartirla?',
    options: JSON.stringify([
      'Compartirla inmediatamente',
      'Creerla porque tiene muchas imágenes',
      'Comprobarla en varias fuentes confiables y revisar su fecha y autor',
      'Cambiar el título para que parezca más interesante'
    ]),
    correct_index: 2,
    explanation: 'Verificar la fuente, la fecha y la información en otros medios confiables ayuda a evitar la desinformación.',
    hint: 'Antes de compartir información, comprueba si es confiable.',
    points: 40,
    difficulty: 'advanced'
  },
];
const insChallenge = db.prepare(`
  INSERT INTO challenges (
    id,
    level_id,
    order_index,
    topic,
    prompt,
    options,
    correct_index,
    explanation,
    hint,
    points,
    difficulty
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT (id) DO NOTHING
`);

await Promise.all(challenges.map(c => insChallenge.run(
  c.id,
  c.level_id,
  c.order_index,
  c.topic,
  c.prompt,
  c.options,
  c.correct_index,
  c.explanation,
  c.hint,
  c.points,
  c.difficulty || 'basic'
)));

// --- diagnóstico inicial ---
// --- diagnóstico inicial ---
const diag = [
  // LÓGICA Y RAZONAMIENTO
  {
    id: 'd1',
    order_index: 1,
    topic: 'Lógica · Patrones',
    prompt: '¿Qué número sigue: 2, 4, 8, 16, ?',
    options: JSON.stringify(['24', '32', '20', '18']),
    correct_index: 1,
    difficulty: 'basic'
  },
  {
    id: 'd6',
    order_index: 2,
    topic: 'Lógica · Razonamiento',
    prompt: 'Si todos los libros de una caja son de matemáticas y algunos libros son de color azul, ¿podemos asegurar que todos los libros azules son de matemáticas?',
    options: JSON.stringify([
      'Sí, siempre',
      'No, no hay información suficiente',
      'Ningún libro azul es de matemáticas',
      'Todos los libros son azules'
    ]),
    correct_index: 1,
    difficulty: 'intermediate'
  },

  // MATEMÁTICAS
  {
    id: 'd2',
    order_index: 3,
    topic: 'Matemáticas',
    prompt: '¿Cuánto es 7 + 5?',
    options: JSON.stringify(['11', '12', '13', '10']),
    correct_index: 1,
    difficulty: 'basic'
  },
  {
    id: 'd7',
    order_index: 4,
    topic: 'Matemáticas · Porcentajes',
    prompt: 'Una camiseta cuesta $60.000 y tiene un descuento del 20 %. ¿Cuánto se descuenta?',
    options: JSON.stringify(['$6.000', '$10.000', '$12.000', '$15.000']),
    correct_index: 2,
    difficulty: 'intermediate'
  },

  // AJEDREZ
  {
    id: 'd3',
    order_index: 5,
    topic: 'Ajedrez básico',
    prompt: '¿Cuántas casillas tiene un tablero de ajedrez?',
    options: JSON.stringify(['32', '48', '64', '100']),
    correct_index: 2,
    difficulty: 'basic'
  },
  {
    id: 'd8',
    order_index: 6,
    topic: 'Ajedrez · Movimiento',
    prompt: '¿Qué pieza de ajedrez puede saltar sobre otras piezas?',
    options: JSON.stringify(['Torre', 'Alfil', 'Caballo', 'Reina']),
    correct_index: 2,
    difficulty: 'intermediate'
  },

  // DOMINÓ
  {
    id: 'd4',
    order_index: 7,
    topic: 'Dominó básico',
    prompt: '¿Cuántas fichas tiene un dominó doble-seis completo?',
    options: JSON.stringify(['28', '24', '36', '21']),
    correct_index: 0,
    difficulty: 'basic'
  },
  {
    id: 'd9',
    order_index: 8,
    topic: 'Dominó · Estrategia',
    prompt: 'Si los extremos de una cadena muestran 2 y 5, ¿qué ficha puede colocarse en uno de esos extremos?',
    options: JSON.stringify(['[1|3]', '[4|6]', '[5|6]', '[1|1]']),
    correct_index: 2,
    difficulty: 'intermediate'
  },

  // ESTADÍSTICA Y PROBABILIDAD
  {
    id: 'd10',
    order_index: 9,
    topic: 'Estadística · Datos',
    prompt: 'En una encuesta, 4 estudiantes prefieren fútbol, 3 baloncesto y 5 voleibol. ¿Cuántos participaron?',
    options: JSON.stringify(['10', '11', '12', '13']),
    correct_index: 2,
    difficulty: 'basic'
  },
  {
    id: 'd11',
    order_index: 10,
    topic: 'Probabilidad',
    prompt: 'Al lanzar una moneda equilibrada, ¿cuál es la probabilidad de obtener cara?',
    options: JSON.stringify(['1/4', '1/2', '1/3', '1']),
    correct_index: 1,
    difficulty: 'intermediate'
  },

  // CIENCIAS
  {
    id: 'd12',
    order_index: 11,
    topic: 'Ciencias · Naturaleza',
    prompt: '¿Qué necesitan principalmente las plantas para realizar la fotosíntesis?',
    options: JSON.stringify([
      'Luz solar, agua y dióxido de carbono',
      'Arena, plástico y oxígeno',
      'Solo agua',
      'Oscuridad y tierra'
    ]),
    correct_index: 0,
    difficulty: 'basic'
  },
  {
    id: 'd13',
    order_index: 12,
    topic: 'Ciencias · Materia',
    prompt: '¿Qué sucede con las partículas de una sustancia cuando generalmente aumenta su temperatura?',
    options: JSON.stringify([
      'Dejan de moverse',
      'Aumenta su movimiento',
      'Desaparecen',
      'Se convierten siempre en líquido'
    ]),
    correct_index: 1,
    difficulty: 'intermediate'
  },

  // CULTURA GENERAL
  {
    id: 'd5',
    order_index: 13,
    topic: 'Cultura general',
    prompt: 'Si hoy es martes, ¿qué día será dentro de 3 días?',
    options: JSON.stringify(['Jueves', 'Viernes', 'Sábado', 'Miércoles']),
    correct_index: 1,
    difficulty: 'basic'
  },
  {
    id: 'd14',
    order_index: 14,
    topic: 'Cultura general · Geografía',
    prompt: '¿Cuáles son los dos espacios marítimos que bañan las costas colombianas?',
    options: JSON.stringify([
      'Océano Índico y mar Mediterráneo',
      'Océano Pacífico y mar Caribe',
      'Océano Ártico y mar Rojo',
      'Océano Atlántico y mar Negro'
    ]),
    correct_index: 1,
    difficulty: 'intermediate'
  }
];
const insDiag = db.prepare(`
  INSERT INTO diagnostic_questions (
    id,
    order_index,
    topic,
    prompt,
    options,
    correct_index,
    difficulty
  )
  VALUES (?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT (id) DO NOTHING
`);

await Promise.all(diag.map(d => insDiag.run(
  d.id,
  d.order_index,
  d.topic,
  d.prompt,
  d.options,
  d.correct_index,
  d.difficulty
)));

const insertPractice = db.prepare(`
  INSERT INTO practice_questions
    (id, level_id, order_index, prompt, options, correct_index, explanation)
  VALUES (?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT (id) DO NOTHING
`);
await Promise.all(educationalContent.practiceQuestions.map(question =>
  insertPractice.run(
    question.id,
    question.level_id,
    question.order_index,
    question.prompt,
    JSON.stringify(question.options),
    question.correct_index,
    question.explanation
  )
));

const insertDiscovery = db.prepare(`
  INSERT INTO discovery_activities
    (id, category, title, prompt, options, correct_index, explanation, points)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT (id) DO NOTHING
`);
await Promise.all(educationalContent.discoveryActivities.map(activity =>
  insertDiscovery.run(
    activity.id,
    activity.category,
    activity.title,
    activity.prompt,
    JSON.stringify(activity.options),
    activity.correct_index,
    activity.explanation,
    activity.points
  )
));

const insertLibraryLesson = db.prepare(`
  INSERT INTO library_lessons
    (id, category, icon, title, description, level, time, color, content,
     question, answers, correct_answer, explanation)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT (id) DO NOTHING
`);
await Promise.all(educationalContent.libraryLessons.map(lesson =>
  insertLibraryLesson.run(
    String(lesson.id),
    lesson.category,
    lesson.icon,
    lesson.title,
    lesson.description,
    lesson.level,
    lesson.time,
    lesson.color,
    JSON.stringify(lesson.content),
    lesson.question,
    JSON.stringify(lesson.answers),
    lesson.correct,
    lesson.explanation
  )
));

// --- logros ---
const achievements = [
  { id: 'first-level', name: 'Primer nivel', icon: '🏆', description: 'Completaste tu primer nivel.' },
  { id: 'chess-knight', name: 'Caballo saltarín', icon: '♞', description: 'Aprendiste el movimiento del caballo.' },
  { id: 'domino-double', name: 'Doble seis', icon: '🁛', description: 'Superaste el reto de probabilidad del dominó.' },
  { id: 'diagonal-master', name: 'Maestro de diagonales', icon: '♗', description: 'Dominaste las diagonales del alfil.' },
  { id: 'queen-strategy', name: 'Estratega de la reina', icon: '♕', description: 'Comprendiste el poder de la reina.' },
  { id: 'chess-checkmate', name: 'Defensor del rey', icon: '♔', description: 'Aprendiste a reconocer jaque y jaque mate.' },
  { id: 'domino-strategist', name: 'Estratega de dominó', icon: '🎯', description: 'Completaste el módulo de estrategia.' },
  { id: 'domino-memory', name: 'Memoria numérica', icon: '🧠', description: 'Completaste el módulo de memoria y probabilidad.' },
  { id: 'ludex-scholar', name: 'Erudito Ludex', icon: '⭐', description: 'Completaste cinco niveles educativos.' }
];
const insAch = db.prepare('INSERT INTO achievements (id, name, icon, description) VALUES (?,?,?,?) ON CONFLICT DO NOTHING');
await Promise.all(achievements.map(a => insAch.run(a.id, a.name, a.icon, a.description)));

// --- inicializar progreso de estudiantes de ejemplo: nivel 1 desbloqueado ---
const students = await db.prepare("SELECT id FROM users WHERE role='student'").all();
const levels = await db.prepare('SELECT id, game_id, order_index FROM levels').all();
const insProg = db.prepare(`INSERT INTO student_progress (user_id, game_id, level_id, unlocked) VALUES (?,?,?,?) ON CONFLICT DO NOTHING`);
const insPoints = db.prepare('INSERT INTO student_points (user_id, total_points) VALUES (?, 0) ON CONFLICT DO NOTHING');
await Promise.all(students.flatMap(s => [
  insPoints.run(s.id),
  ...levels.map(l => insProg.run(s.id, l.game_id, l.id, l.order_index === 1 ? 1 : 0))
]));

console.log('Seed completado.');
}

main()
  .catch(error => {
    console.error('No se pudo inicializar la base de datos:', error);
    process.exitCode = 1;
  })
  .finally(() => db.close());