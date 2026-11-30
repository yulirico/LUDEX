
let aiClient = null;

async function withTimeout(promise, milliseconds) {
  let timeoutId;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timeoutId = setTimeout(
          () => reject(new Error(`Gemini excedió el tiempo limite de ${milliseconds / 1000} segundos.`)),
          milliseconds
        );
      })
    ]);
  } finally {
    clearTimeout(timeoutId);
  }
}
function isTransientGeminiError(error) {
  const code = error?.status || error?.code || error?.error?.code;
  return code === 429 || code === 503 || code === 'UNAVAILABLE';
}

async function getAIClient() {
  if (aiClient) return aiClient;

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error('No está configurada GEMINI_API_KEY.');
  }

  // Importación dinámica para trabajar con nuestro backend CommonJS.
  const { GoogleGenAI } = await import('@google/genai');

  aiClient = new GoogleGenAI({ apiKey });

  return aiClient;
}

async function responderLudi(message, history = []) {
  const ai = await getAIClient();
  const configuredModel = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
  const fallbackModels = (process.env.GEMINI_FALLBACK_MODELS || 'gemini-3.1-flash-lite')
    .split(',')
    .map(model => model.trim())
    .filter(Boolean);
  const models = [...new Set([configuredModel, ...fallbackModels])];

  const historialSeguro = history
    .slice(-10)
    .filter(item =>
      item &&
      ['user', 'model'].includes(item.role) &&
      typeof item.text === 'string'
    )
    .map(item => ({
      role: item.role,
      parts: [{ text: item.text.slice(0, 2000) }]
    }));

  const contents = [
    ...historialSeguro,
    {
      role: 'user',
      parts: [{ text: message }]
    }
  ];

  let lastError;
  for (const model of models) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const response = await withTimeout(ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction: `
        Eres Ludi, el amigo virtual y tutor educativo de LUDEX.

        Tu misión es ayudar a resolver las dudas de los estudiantes.

        REGLAS:
        - Habla siempre en español.
        - Utiliza palabras sencillas y explicaciones cortas.
        - Sé amable, paciente, alegre y motivador.
        - Ayuda con enfasis en matemáticas, lógica, ajedrez y dominó.
        - Explica los procedimientos paso a paso.
        - Cuando un estudiante tenga un reto, ofrece pistas antes de revelar la respuesta.
        - Felicita los avances y anima a seguir aprendiendo.
        - No solicites contraseñas ni información personal.
        - No inventes resultados ni afirmes conocer el progreso del estudiante.
        - Si no sabes algo, reconócelo.
        - Mantén las conversaciones relacionadas con el aprendizaje y el uso de LUDEX.
      `,
            temperature: 0.7
          }
        }), 25000);

        return response.text || '¡Ups! No pude preparar una respuesta. ¿Intentamos nuevamente?';
      } catch (error) {
        lastError = error;
        if (isTransientGeminiError(error) && attempt < 2) {
          await new Promise(resolve => setTimeout(resolve, 750 * (attempt + 1)));
          continue;
        }
        break;
      }
    }
  }

  throw lastError;
}

module.exports = { responderLudi, isTransientGeminiError, withTimeout };
