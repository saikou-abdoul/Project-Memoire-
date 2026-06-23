import { useState, useRef, useEffect } from 'react';
import { Demandes } from '../api';

// Assistant RAG flottant — répond aux questions à partir du catalogue officiel
const SUGGESTIONS = [
  'Quels documents pour la CNI ?',
  'Comment obtenir un passeport ?',
  'Combien coûte un acte de naissance ?',
];

export default function ChatAssistant() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'bot', text: "Bonjour 👋 Je suis l'assistant du Guichet Unique. Posez-moi une question sur les services administratifs (CNI, passeport, acte de naissance…)." },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, open, loading]);

  const envoyer = async (question) => {
    const q = (question ?? input).trim();
    if (!q || loading) return;
    setInput('');
    // Historique = messages précédents (avant la question courante)
    const history = messages.map((m) => ({ role: m.role, text: m.text }));
    setMessages((m) => [...m, { role: 'user', text: q }]);
    setLoading(true);
    try {
      const { ok, data } = await Demandes.assistant(q, history);
      if (!ok) throw new Error(data.message || 'Erreur');
      setMessages((m) => [...m, { role: 'bot', text: data.answer, sources: data.sources, confidence: data.confidence }]);
    } catch {
      setMessages((m) => [...m, { role: 'bot', text: "Désolé, une erreur est survenue. Réessayez." }]);
    } finally { setLoading(false); }
  };

  return (
    <>
      {/* Bouton flottant */}
      <button className="chat-fab" onClick={() => setOpen((o) => !o)} title="Assistant Guichet Unique">
        {open ? '✕' : '💬'}
      </button>

      {/* Fenêtre de chat */}
      {open && (
        <div className="chat-window">
          <div className="chat-header">
            <div>
              <div className="chat-title">🤖 Assistant Guichet Unique</div>
              <div className="chat-sub">Réponses basées sur le catalogue officiel · RAG</div>
            </div>
            <button className="chat-close" onClick={() => setOpen(false)}>✕</button>
          </div>

          <div className="chat-body">
            {messages.map((m, i) => (
              <div key={i} className={`chat-msg ${m.role}`}>
                <div className="chat-bubble">
                  {m.text.split('\n').map((line, j) => <div key={j}>{line}</div>)}
                  {m.sources?.length > 0 && (
                    <div className="chat-sources">
                      📎 Source{m.sources.length > 1 ? 's' : ''} : {m.sources.join(' · ')}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="chat-msg bot">
                <div className="chat-bubble"><span className="chat-typing">●●●</span></div>
              </div>
            )}

            {messages.length === 1 && (
              <div className="chat-suggestions">
                {SUGGESTIONS.map((s) => (
                  <button key={s} className="chat-suggestion" onClick={() => envoyer(s)}>{s}</button>
                ))}
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="chat-input-row">
            <input
              className="chat-input"
              placeholder="Posez votre question…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && envoyer()}
            />
            <button className="chat-send" onClick={() => envoyer()} disabled={loading || !input.trim()}>➤</button>
          </div>
        </div>
      )}
    </>
  );
}
