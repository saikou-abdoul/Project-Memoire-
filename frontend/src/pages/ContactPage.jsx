import { PublicHeader, PublicFooter, COORDONNEES } from '../components/PublicLayout';
import Icon from '../components/Icon';

export default function ContactPage() {
  return (
    <div className="gov-home">
      <PublicHeader />

      <main>
        <section className="gov-cta">
          <div className="gov-container gov-cta-inner">
            <div>
              <h2>Une question ? Parlons-en</h2>
              <p>Notre équipe vous répond dans les meilleurs délais.</p>
            </div>
          </div>
        </section>

        <section className="gov-section">
          <div className="gov-container gov-contact-grid">
            {COORDONNEES.map((c) => (
              <div className="gov-contact-card" key={c.label}>
                <div className="gov-contact-icon"><Icon name={c.icon} size={20} /></div>
                <div>
                  <div className="gov-contact-label">{c.label}</div>
                  <div className="gov-contact-valeur">{c.valeur}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
