import { useDocumentTitle } from '../../hooks/useDocumentTitle'

const channels = [
  {
    number: '01',
    name: 'WhatsApp',
    detail: '+229 94 79 64 25',
    description: 'Une question sur une pièce, une taille ou ta commande ? Écris-nous.',
    href: 'https://wa.me/22994796425',
    action: 'Discuter sur WhatsApp',
    mark: 'WA',
    className: 'is-whatsapp',
  },
  {
    number: '02',
    name: 'Instagram',
    detail: '@dripcvlture_official',
    description: 'Retrouve l’univers Drip Zone et les dernières inspirations.',
    href: 'https://www.instagram.com/dripcvlture_official?dmpr=MW1xaHM2NXRqeTY0cw%3D%3D&utm_source=qr',
    action: 'Ouvrir Instagram',
    mark: 'IG',
    className: 'is-instagram',
  },
  {
    number: '03',
    name: 'TikTok',
    detail: '@dripzoneofficiel8',
    description: 'Le drip en mouvement. Suis-nous sur TikTok.',
    href: 'https://www.tiktok.com/@dripzoneofficiel8?_r=1&_t=ZS-9Bv76rhpyRK',
    action: 'Ouvrir TikTok',
    mark: 'TK',
    className: 'is-tiktok',
  },
]

export function ContactPage() {
  useDocumentTitle('Contact')

  return (
    <div className="contact-page">
      <section className="contact-hero">
        <div>
          <p className="editorial-kicker"><span /> ON EST À L’ÉCOUTE / AVENUE229</p>
          <h1>On se parle<span>.</span></h1>
          <p>Besoin d’un renseignement ? Choisis ton canal et viens nous écrire.</p>
        </div>
        <div className="contact-hero-stamp" aria-hidden="true"><span>DRIP</span><strong>229</strong><span>ZONE</span></div>
      </section>

      <section className="contact-channels" aria-label="Nos contacts et réseaux sociaux">
        {channels.map((channel) => (
          <article className={`contact-channel ${channel.className}`} key={channel.number}>
            <div className="contact-channel-top"><span>{channel.number} / 03</span><span className="contact-channel-mark" aria-hidden="true">{channel.mark}</span></div>
            <div>
              <p className="editorial-kicker">RESTONS CONNECTÉS</p>
              <h2>{channel.name}</h2>
              <strong className="contact-channel-handle">{channel.detail}</strong>
              <p className="contact-channel-description">{channel.description}</p>
            </div>
            <a href={channel.href} target="_blank" rel="noopener noreferrer" className="contact-channel-link">
              {channel.action}<span aria-hidden="true">↗</span>
            </a>
          </article>
        ))}
      </section>

      <section className="contact-footnote">
        <img src="/brand-mascot.png" alt="" aria-hidden="true" width={386} height={379} />
        <div><p className="editorial-kicker">AVENUE229 / FAIS PARLER TON DRIP</p><p>Pour une réponse plus directe, retrouve-nous sur WhatsApp.</p></div>
        <a href={channels[0].href} target="_blank" rel="noopener noreferrer" aria-label="Contacter Drip Zone sur WhatsApp">Écrire <span aria-hidden="true">↗</span></a>
      </section>
    </div>
  )
}
