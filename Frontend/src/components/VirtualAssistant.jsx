
import { useState } from 'react';
import { api } from '../api';

export default function VirtualAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  async function sendMessage(event) {
    event.preventDefault();

    const question = message.trim();

    if (!question || isLoading) return;

    const updatedMessages = [
      ...messages,
      { role: 'user', text: question }
    ];

    setMessages(updatedMessages);
    setMessage('');
    setIsLoading(true);

    try {
      const history = updatedMessages
        .slice(0, -1)
        .slice(-10);

      const response = await api.ludiChat(question, history);

      setMessages([
        ...updatedMessages,
        {
          role: 'model',
          text: response.reply
        }
      ]);
    } catch (error) {
      setMessages([
        ...updatedMessages,
        {
          role: 'model',
          text: error?.message
            || '¡Ups! No pude responder en este momento. Inténtalo nuevamente. 😊'
        }
      ]);

      console.error('Error al conversar con Ludi:', error);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="virtual-assistant">
      {isOpen && (
        <div className="assistant-window">

          <div className="assistant-header">
            <div className="assistant-title">
              <img src="/robo-ludex.svg" alt="Ludi" />

              <div>
                <strong>¡Hola! Soy Ludi</strong>
                <small>Tu amigo virtual de LUDEX</small>
              </div>
            </div>

            <button
              className="assistant-close"
              onClick={() => setIsOpen(false)}
              aria-label="Cerrar asistente"
            >
              ×
            </button>
          </div>

          <div className="assistant-messages">
            <div className="assistant-message">
              ¡Hola! 👋 Soy Ludi, tu compañero de aventuras.

              <br /><br />

              Puedes preguntarme sobre tus actividades,
              juegos y temas de aprendizaje. ¡Estoy aquí para ayudarte!
            </div>

            {messages.map((item, index) => (
              <div
                key={index}
                className={
                  item.role === 'user'
                    ? 'assistant-user-message'
                    : 'assistant-message'
                }
              >
                {item.text}
              </div>
            ))}

            {isLoading && (
              <div className="assistant-message">
                Ludi está pensando... 🤔
              </div>
            )}
          </div>

          <form className="assistant-input" onSubmit={sendMessage}>
            <input
              type="text"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Escribe tu pregunta..."
              disabled={isLoading}
              maxLength={1000}
            />

            <button
              type="submit"
              disabled={!message.trim() || isLoading}
            >
              Enviar
            </button>
          </form>

          <div className="assistant-footer">
            ¡Tu aventura de aprendizaje continúa! 🚀
          </div>

        </div>
      )}

      <button
        className="assistant-toggle"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Abrir amigo virtual Ludi"
        title="Hablar con Ludi"
      >
        <img src="/robo-ludex.svg" alt="" />

        {!isOpen && <span>¡Hola! Soy Ludi</span>}
      </button>
    </div>
  );
}

