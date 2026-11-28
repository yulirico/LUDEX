
const express = require('express');
const { requireAuth } = require('../auth');
const { responderLudi } = require('../services/ludiService');

const router = express.Router();

router.post('/chat', requireAuth, async (req, res) => {
  try {
    const { message, history = [] } = req.body;

    if (typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({
        error: 'Escribe un mensaje para Ludi.'
      });
    }

    if (message.length > 1000) {
      return res.status(400).json({
        error: 'El mensaje no puede superar los 1000 caracteres.'
      });
    }

    if (!Array.isArray(history) || history.length > 10) {
      return res.status(400).json({
        error: 'El historial de conversación no es válido.'
      });
    }

    const reply = await responderLudi(
      message.trim(),
      history
    );

    res.json({ reply });

  } catch (error) {
    console.error('Error al comunicarse con Gemini:', error.message);

    res.status(500).json({
      error: 'Ludi no pudo responder en este momento. Inténtalo nuevamente.'
    });
  }
});

module.exports = router;
