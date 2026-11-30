import { useState, useRef, useEffect } from 'react';
import { Demandes } from '../api';
import { useAuth } from '../context/AuthContext';
import Icon from './Icon';

// Suggestions et accueil selon le profil
const SUGGESTIONS_CITOYEN = [
  'Quels documents pour la CNI ?',
  'Comment obtenir un passeport ?',
  'Combien coûte un acte de naissance ?',
];
const SUGGESTIONS_AGENT = [
  'Comment valider une demande ?',
  'Combien de demandes en attente ?',
  'Comment assigner un UIN à une pré-inscription ?',
];
const ACCUEIL_CITOYEN = "Bonjour 👋 Je suis l'assistant du Guichet Unique. Posez-moi une question sur les services administratifs (CNI, passeport, acte de naissance…).";
const ACCUEIL_AGENT   = "Bonjour 👋 Assistant des agents du Guichet Unique. Je peux vous aider à traiter les demandes, gérer les pré-inscriptions, ou consulter les statistiques en direct.";
// Le visiteur n'a pas de compte : il s'informe avant d'en créer un. Le lui
// dire évite la question qu'il se pose d'abord — « faut-il s'inscrire pour
// savoir ? » — et à laquelle un silence répondrait mal.
const ACCUEIL_VISITEUR = "Bonjour 👋 Je suis l'assistant du Guichet Unique. Posez votre question sans créer de compte : pièces à fournir, délai, coût, où retirer le document.";

export default function ChatAssistant() {
  const { role, token } = useAuth();
  const estAgent    = role === 'AGENT' || role === 'ADMIN';
  const estVisiteur = !token;
  const SUGGESTIONS = estAgent ? SUGGESTIONS_AGENT : SUGGESTIONS_CITOYEN;

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'bot',
      text: estAgent ? ACCUEIL_AGENT : estVisiteur ? ACCUEIL_VISITEUR : ACCUEIL_CITOYEN },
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
      const { ok, data } = await Demandes.assistant(q, history, role);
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
        <Icon name={open ? 'x' : 'message'} size={24} />
      </button>

      {/* Fenêtre de chat */}
      {open && (
        <div className="chat-window">
          <div className="chat-header">
            <div>
              <div className="chat-title" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Icon name="bot" size={18} /> Assistant Guichet Unique</div>
              <div className="chat-sub">{estAgent ? 'Assistant agent · données en direct' : 'Réponses basées sur le catalogue officiel · RAG'}</div>
            </div>
            <button className="chat-close" onClick={() => setOpen(false)} style={{ display: 'flex' }}><Icon name="x" size={18} /></button>
          </div>

          <div className="chat-body">
            {messages.map((m, i) => (
              <div key={i} className={`chat-msg ${m.role}`}>
                <div className="chat-bubble">
                  {m.text.split('\n').map((line, j) => <div key={j}>{line}</div>)}
                  {m.sources?.length > 0 && (
                    <div className="chat-sources" style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <Icon name="paperclip" size={12} /> Source{m.sources.length > 1 ? 's' : ''} : {m.sources.join(' · ')}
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
            <button className="chat-send" onClick={() => envoyer()} disabled={loading || !input.trim()}><Icon name="send" size={16} /></button>
          </div>
        </div>
      )}
    </>
  );
}
