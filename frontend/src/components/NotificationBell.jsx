import { useState, useEffect, useRef, useCallback } from 'react';
import { Demandes } from '../api';
import { formatDate } from '../utils/helpers';
import Icon from './Icon';

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [seen, setSeen] = useState(0);   // nombre déjà vu (pour la pastille)
  const ref = useRef(null);

  const charger = useCallback(async () => {
    const { ok, data } = await Demandes.notifications();
    if (ok) setItems(data.notifications || []);
  }, []);

  useEffect(() => {
    charger();
    const t = setInterval(charger, 60000); // rafraîchit chaque minute
    return () => clearInterval(t);
  }, [charger]);

  // Ferme au clic extérieur
  useEffect(() => {
    const onClick = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const nonLues = Math.max(items.length - seen, 0);
  const toggle = () => {
    setOpen((o) => {
      const next = !o;
      if (next) setSeen(items.length); // marquer comme vues à l'ouverture
      return next;
    });
  };

  const color = { success: 'var(--success)', error: 'var(--danger)', warning: 'var(--warning)', info: 'var(--primary-light)' };

  return (
    <div className="notif" ref={ref}>
      <button className="notif-btn" onClick={toggle} title="Notifications" aria-label="Notifications">
        <Icon name="bell" size={19} />
        {nonLues > 0 && <span className="notif-dot">{nonLues > 9 ? '9+' : nonLues}</span>}
      </button>

      {open && (
        <div className="notif-panel">
          <div className="notif-head">
            <span>Notifications</span>
            <span className="notif-count">{items.length}</span>
          </div>
          <div className="notif-list">
            {items.length === 0 ? (
              <div className="notif-empty">
                <Icon name="bell" size={26} />
                <span>Aucune notification</span>
              </div>
            ) : items.map((n, i) => (
              <div className="notif-item" key={i}>
                <span className="notif-ic" style={{ color: color[n.type] || 'var(--muted)' }}>
                  <Icon name={n.icon || 'bell'} size={16} />
                </span>
                <div className="notif-body">
                  <div className="notif-msg">{n.message}</div>
                  {n.date && <div className="notif-date">{formatDate(n.date)}</div>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
