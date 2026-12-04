import { Link } from 'react-router-dom'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

export function AboutPage() {
  useDocumentTitle('À propos')

  return (
    <div className="about-page">
      <section className="about-hero">
        <div className="about-hero-copy">
          <p className="editorial-kicker"><span /> AVENUE229 / NOTRE UNIVERS</p>
          <h1>Le drip<br />a son <em>adresse.</em></h1>
          <p>DRIP ZONE, c’est une vision du streetwear portée par Avenue229 : libre, expressive et toujours en mouvement.</p>
          <Link to="/shop" className="btn">Découvrir Drip Zone <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="about-hero-mark">
          <span>NOTRE TERRAIN</span>
          <strong>229</strong>
          <img src="/brand-mascot.png" alt="La mascotte officielle de Drip Zone" width={386} height={379} />
          <small>BENIN / CULTURE / MOUVEMENT</small>
        </div>
      </section>

      <section className="about-origin">
        <div className="about-origin-aside">
          <span className="about-origin-index">01 / L’ORIGINE</span>
          <span className="about-origin-line" />
          <span className="about-origin-note">Avenue229<br />Fais parler ton drip</span>
        </div>
        <div className="about-origin-copy">
          <p className="editorial-kicker">UNE IDENTITÉ, PAS UN UNIFORME</p>
          <h2>Le 229 comme point de départ.<br /><em>Le monde comme terrain de jeu.</em></h2>
          <p>Drip Zone réunit l’énergie de la culture urbaine et le plaisir de construire son propre style. Sneakers, vêtements, accessoires : chaque pièce ouvre une possibilité, jamais une consigne.</p>
          <p>Notre nom porte une adresse. Notre mascotte, une attitude. Et notre signature rappelle l’essentiel : le style prend tout son sens quand il te ressemble.</p>
        </div>
      </section>

      <section className="about-values">
        <div className="about-values-heading">
          <p className="editorial-kicker">CE QUI NOUS ANIME</p>
          <h2>Porter sa vision.<br /><em>Sans mode d’emploi.</em></h2>
        </div>
        <div className="about-value-list">
          <article><span>01</span><div><h3>Expression personnelle</h3><p>Le meilleur look est celui dans lequel tu te reconnais. On célèbre les choix qui ont du caractère.</p></div></article>
          <article><span>02</span><div><h3>Culture en mouvement</h3><p>Les influences se croisent, les idées circulent et le style continue d’évoluer.</p></div></article>
          <article><span>03</span><div><h3>Esprit Avenue229</h3><p>Une signature ancrée dans le 229, ouverte à toutes les façons de faire parler son drip.</p></div></article>
        </div>
      </section>

      <section className="about-signoff">
        <img src="/brand-wordmark.png" alt="Drip Zone" width={577} height={119} />
        <p>Fais parler ton drip.</p>
        <div><Link to="/editorial" className="btn-outline">Lire l’éditorial</Link><Link to="/contact" className="text-arrow">Nous contacter <span aria-hidden="true">↗</span></Link></div>
      </section>
    </div>
  )
}
