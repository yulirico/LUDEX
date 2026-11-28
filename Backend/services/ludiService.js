
let aiClient = null;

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

  const response = await ai.models.generateContent({
    model: 'gemini-3.8-flash',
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
       temperature: 0.7,
         thinkingConfig: {
        thinkingLevel: 'LOW'
    }
     }
});

  return response.text || '¡Ups! No pude preparar una respuesta. ¿Intentamos nuevamente?';
}

module.exports = { responderLudi };
