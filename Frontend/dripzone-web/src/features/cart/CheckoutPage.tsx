import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { formatXof } from '../../lib/format'
import { controlApi, type StoreOrderResult } from '../../services/control'
import { useCart } from './cart-context'

export function CheckoutPage() {
  useDocumentTitle('Livraison')
  const cart = useCart()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [promoCode, setPromoCode] = useState('')
  const [promoQuote, setPromoQuote] = useState<{ code: string; discount_xof: number; total_xof: number } | null>(null)
  const [promoError, setPromoError] = useState('')
  const [checkingPromo, setCheckingPromo] = useState(false)
  const [placedOrder, setPlacedOrder] = useState<StoreOrderResult | null>(null)
  const [whatsAppLink, setWhatsAppLink] = useState('')
  const [idempotencyKey] = useState(() => crypto.randomUUID())

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!cart.items.length || submitting) return
    const form = new FormData(event.currentTarget)
    const customer = {
      name: String(form.get('name')).trim(),
      phone: String(form.get('phone')).trim(),
      email: String(form.get('email')).trim(),
      address: String(form.get('address')).trim(),
      city: String(form.get('city')).trim(),
      instructions: String(form.get('instructions')).trim(),
    }
    // Reserve the WhatsApp tab during the user gesture; the fallback link below
    // remains available in browsers that block pop-ups.
    const whatsAppWindow = window.open('about:blank', '_blank')
    if (whatsAppWindow) whatsAppWindow.opener = null
    setSubmitting(true)
    setError('')
    try {
      const order = await controlApi.placeStoreOrder({
        idempotency_key: idempotencyKey,
        customer_name: customer.name,
        customer_phone: customer.phone,
        customer_email: customer.email || undefined,
        delivery_address: customer.address,
        delivery_city: customer.city || undefined,
        delivery_instructions: customer.instructions || undefined,
        promo_code: promoQuote?.code === promoCode.trim().toUpperCase() ? promoQuote.code : undefined,
        items: cart.items.map((item) => ({ variant_id: item.variantId, quantity: item.quantity })),
      })
      const message = [
        `Nouvelle commande Drip Zone · ${order.reference}`,
        '',
        `Client : ${customer.name}`,
        `Téléphone : ${customer.phone}`,
        customer.email ? `E-mail : ${customer.email}` : '',
        `Adresse : ${customer.address}`,
        customer.city ? `Ville : ${customer.city}` : '',
        customer.instructions ? `Repères : ${customer.instructions}` : '',
        '',
        'Articles :',
        ...order.items.map((item) => `• ${item.quantity} × ${item.product_name} (${item.sku})${[item.size, item.color].filter(Boolean).length ? ` · ${[item.size, item.color].filter(Boolean).join(' / ')}` : ''} — ${formatXof(item.subtotal_xof)}`),
        '',
        `Sous-total : ${formatXof(order.subtotal_xof)}`,
        order.discount_xof > 0 ? `Réduction ${order.promo_code ?? ''} : − ${formatXof(order.discount_xof)}` : '',
        `Frais de livraison : ${order.delivery_fee_xof === null ? 'à confirmer avec le client' : formatXof(order.delivery_fee_xof)}`,
        `Total produits : ${formatXof(order.total_xof)}`,
        '',
        'Merci de contacter le client pour confirmer la livraison et le montant final.',
      ].filter(Boolean).join('\n')
      const link = `https://wa.me/22994796425?text=${encodeURIComponent(message)}`
      setWhatsAppLink(link)
      if (whatsAppWindow) whatsAppWindow.location.href = link
      setPlacedOrder(order)
      cart.clear()
    } catch (cause) {
      whatsAppWindow?.close()
      setError(cause instanceof Error ? cause.message : 'La commande n’a pas pu être envoyée.')
    } finally {
      setSubmitting(false)
    }
  }

  async function applyPromo() {
    const code = promoCode.trim().toUpperCase()
    if (!code || checkingPromo) return
    setCheckingPromo(true)
    setPromoError('')
    setPromoQuote(null)
    try {
      const quote = await controlApi.validateStorePromoCode({
        code,
        items: cart.items.map((item) => ({ variant_id: item.variantId, quantity: item.quantity })),
      })
      setPromoQuote(quote)
    } catch (cause) {
      setPromoError(cause instanceof Error ? cause.message : 'Ce code n’a pas pu être vérifié.')
    } finally {
      setCheckingPromo(false)
    }
  }

  if (placedOrder) {
    return (
      <main className="store-checkout-page">
        <section className="store-order-confirmation">
          <p className="font-impact text-xs uppercase tracking-[0.24em] text-dz-blue">COMMANDE ENREGISTRÉE</p>
          <h1 className="mt-4 font-display text-5xl">On s’occupe de la suite<span className="text-earth">.</span></h1>
          <p className="mt-5 text-sm leading-7 text-ink/65">Ta commande est enregistrée. WhatsApp s’ouvre avec son récapitulatif et tes coordonnées pour prévenir l’équipe. Envoie le message pour qu’elle puisse te contacter et confirmer les frais de livraison.</p>
          <div className="store-order-reference"><span>RÉFÉRENCE</span><strong>{placedOrder.reference}</strong></div>
          <div className="store-cart-summary-row"><span>Sous-total produits</span><strong>{formatXof(placedOrder.subtotal_xof)}</strong></div>
          {placedOrder.discount_xof > 0 && <div className="store-cart-summary-row"><span>Code {placedOrder.promo_code}</span><strong>− {formatXof(placedOrder.discount_xof)}</strong></div>}
          <div className="store-cart-summary-row"><span>Total produits</span><strong>{formatXof(placedOrder.total_xof)}</strong></div>
          <p className="mt-3 text-xs text-ink/55">Aucun paiement n’a été confirmé ni débité sur cette page.</p>
          {whatsAppLink && <a href={whatsAppLink} target="_blank" rel="noopener noreferrer" className="btn mt-5 w-full">Ouvrir WhatsApp et envoyer le récapitulatif</a>}
          <Link to="/shop" className="btn mt-8">Retour à la boutique</Link>
        </section>
      </main>
    )
  }

  if (!cart.items.length) {
    return (
      <main className="store-checkout-page">
        <section className="store-cart-empty">
          <h1 className="font-display text-4xl">Ton panier est vide.</h1>
          <Link to="/shop" className="btn mt-6">Voir la collection</Link>
        </section>
      </main>
    )
  }

  return (
    <main className="store-checkout-page">
      <header className="store-cart-heading">
        <p className="font-impact text-xs uppercase tracking-[0.24em] text-dz-blue">ÉTAPE 02 / LIVRAISON</p>
        <h1 className="font-display text-5xl leading-none sm:text-6xl">Où te livrer<span className="text-earth"> ?</span></h1>
        <p className="mt-4 max-w-xl text-sm leading-6 text-ink/60">Renseigne tes coordonnées et une adresse de livraison. Le retrait en boutique n’est pas proposé.</p>
      </header>
      <div className="store-checkout-layout">
        <form className="store-checkout-form" onSubmit={submit}>
          <div className="store-checkout-section-title"><span>01</span><h2>Tes coordonnées</h2></div>
          <label>Nom complet<input name="name" autoComplete="name" maxLength={150} required /></label>
          <div className="store-checkout-grid">
            <label>Téléphone<input name="phone" type="tel" autoComplete="tel" maxLength={30} required /></label>
            <label>E-mail <span>(facultatif)</span><input name="email" type="email" autoComplete="email" maxLength={255} /></label>
          </div>
          <div className="store-checkout-section-title"><span>02</span><h2>Adresse de livraison</h2></div>
          <label>Adresse complète<input name="address" autoComplete="street-address" maxLength={1000} placeholder="Quartier, rue, repère…" required /></label>
          <label>Ville<input name="city" autoComplete="address-level2" maxLength={120} /></label>
          <label>Instructions <span>(facultatif)</span><textarea name="instructions" rows={3} maxLength={1000} placeholder="Repère utile pour le livreur…" /></label>
          <section className="store-promo-entry" aria-label="Code promo">
            <label htmlFor="checkout-promo">Code promo <span>(facultatif)</span></label>
            <div><input id="checkout-promo" value={promoCode} maxLength={32} onChange={(event) => { setPromoCode(event.target.value.toUpperCase()); setPromoQuote(null); setPromoError('') }} placeholder="EXEMPLE10" /><button type="button" className="btn-outline" disabled={checkingPromo || !promoCode.trim()} onClick={applyPromo}>{checkingPromo ? 'Vérification…' : 'Appliquer'}</button></div>
            {promoQuote && <p className="store-promo-success">{promoQuote.code} appliqué · − {formatXof(promoQuote.discount_xof)}</p>}
            {promoError && <p className="store-checkout-error" role="alert">{promoError}</p>}
          </section>
          {error && <p className="store-checkout-error" role="alert">{error}</p>}
          <button type="submit" className="btn mt-2 w-full" disabled={submitting}>
            {submitting ? 'Envoi en cours…' : 'Envoyer ma demande de commande'}
          </button>
          <label className="store-whatsapp-consent"><input type="checkbox" name="whatsapp_consent" required /><span>J’accepte de transmettre mes coordonnées et le récapitulatif de cette commande à Drip Zone via WhatsApp afin de confirmer la livraison.</span></label>
          <p className="mt-1 text-center text-xs leading-5 text-ink/50">Après l’enregistrement, WhatsApp préparera un message à envoyer à l’équipe. Aucun paiement n’est demandé ici.</p>
        </form>
        <aside className="store-cart-summary">
          <p className="font-impact text-[10px] uppercase tracking-[0.18em] text-ink/50">TA SÉLECTION</p>
          {cart.items.map((item) => <div className="store-checkout-item" key={item.variantId}><span>{item.quantity} × {item.productName}<small>{item.sku}</small></span><strong>{formatXof(item.unitPriceXof * item.quantity)}</strong></div>)}
          <div className="store-cart-summary-row"><span>Sous-total produits</span><strong>{formatXof(cart.subtotal)}</strong></div>
          {promoQuote && <div className="store-cart-summary-row"><span>Code {promoQuote.code}</span><strong>− {formatXof(promoQuote.discount_xof)}</strong></div>}
          <div className="store-cart-summary-row"><span>Total produits</span><strong>{formatXof(promoQuote?.total_xof ?? cart.subtotal)}</strong></div>
          <div className="store-cart-summary-row"><span>Livraison</span><span>À confirmer</span></div>
          <p className="store-cart-delivery-note">Les prix sont recalculés côté serveur au moment de l’envoi de la commande.</p>
          <Link to="/cart" className="store-cart-back">← Modifier le panier</Link>
        </aside>
      </div>
    </main>
  )
}
