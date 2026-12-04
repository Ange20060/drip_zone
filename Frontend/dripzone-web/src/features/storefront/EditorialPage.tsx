import { Link } from 'react-router-dom'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

const principles = [
  {
    number: '01',
    title: 'La démarche',
    copy: 'Le style commence dans la façon d’avancer. Choisis des pièces qui suivent ton mouvement, pas les règles des autres.',
  },
  {
    number: '02',
    title: 'La silhouette',
    copy: 'Une coupe, une couleur, un contraste. Compose ton look comme une signature qui n’appartient qu’à toi.',
  },
  {
    number: '03',
    title: 'Le détail',
    copy: 'Le dernier détail change toute l’allure. C’est là que ton œil, ton énergie et ton drip se rencontrent.',
  },
]

export function EditorialPage() {
  useDocumentTitle('Éditorial')

  return (
    <div className="editorial-page">
      <section className="editorial-hero">
        <div className="editorial-hero-copy">
          <p className="editorial-kicker"><span /> DRIP ZONE / CARNET 001</p>
          <h1>Le style<br /><em>en mouvement.</em></h1>
          <p className="editorial-hero-description">
            Pas besoin de permission pour prendre ta place.
            Ton drip raconte déjà quelque chose — fais-le parler.
          </p>
          <Link to="/shop" className="btn">Trouver ta pièce <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="editorial-hero-art" aria-label="La mascotte Drip Zone, signature de l’univers Avenue229">
          <span className="editorial-art-number" aria-hidden="true">229</span>
          <span className="editorial-art-index">AVENUE229 / ÉDITION 01</span>
          <div className="editorial-art-ring" />
          <img src="/brand-mascot.png" alt="Mascotte Drip Zone" width={386} height={379} />
          <span className="editorial-art-caption">Fais parler ton drip</span>
        </div>
      </section>

      <div className="editorial-ribbon" aria-label="Une attitude, mille façons de la porter">
        <div className="editorial-ribbon-track" aria-hidden="true">
          {Array.from({ length: 2 }, (_, row) => (
            <span key={row}>UNE ATTITUDE <i>✳</i> MILLE FAÇONS DE LA PORTER <i>✳</i> AVENUE229 <i>✳</i> TON STYLE, TES CODES <i>✳</i></span>
          ))}
        </div>
      </div>

      <section className="editorial-manifesto">
        <div className="editorial-section-label"><span>LE MANIFESTE</span><span>01 — 03</span></div>
        <div className="editorial-manifesto-layout">
          <h2>Tu ne suis pas<br />le mouvement.<br /><em>Tu le crées.</em></h2>
          <div>
            <p className="editorial-manifesto-lead">La rue est un terrain d’expression. Chaque silhouette y ajoute sa voix.</p>
            <p>Drip Zone célèbre celles et ceux qui osent mélanger les influences, choisir leur propre rythme et faire d’un look une prise de position. Pas de formule à copier : juste des pièces, des idées et l’espace pour t’approprier les deux.</p>
            <Link to="/about" className="text-arrow">L’esprit Drip Zone <span aria-hidden="true">↗</span></Link>
          </div>
        </div>
      </section>

      <section className="editorial-principles">
        <div className="editorial-principles-heading">
          <p className="editorial-kicker">TROIS REPÈRES / UNE SEULE RÈGLE</p>
          <h2>La tienne.</h2>
        </div>
        <div className="editorial-principles-grid">
          {principles.map((principle) => (
            <article key={principle.number} className="editorial-principle">
              <span>{principle.number}</span>
              <h3>{principle.title}</h3>
              <p>{principle.copy}</p>
              <i aria-hidden="true">✳</i>
            </article>
          ))}
        </div>
      </section>

      <section className="editorial-endnote">
        <span className="editorial-endnote-mark" aria-hidden="true">DZ</span>
        <div>
          <p className="editorial-kicker">À TOI DE JOUER</p>
          <h2>La suite s’écrit<br /><em>dans la rue.</em></h2>
          <Link to="/shop" className="btn">Explorer la sélection <span aria-hidden="true">↗</span></Link>
        </div>
      </section>
    </div>
  )
}
