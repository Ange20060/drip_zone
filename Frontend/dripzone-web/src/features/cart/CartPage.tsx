import { Link } from 'react-router-dom'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { formatXof } from '../../lib/format'
import { useCart } from './cart-context'

export function CartPage() {
  useDocumentTitle('Panier')
  const cart = useCart()

  return (
    <main className="store-cart-page">
      <header className="store-cart-heading">
        <p className="font-impact text-xs uppercase tracking-[0.24em] text-dz-blue">SÉLECTION / {String(cart.count).padStart(2, '0')}</p>
        <h1 className="font-display text-5xl leading-none sm:text-6xl">Ton panier<span className="text-earth">.</span></h1>
      </header>
      {cart.items.length === 0 ? (
        <section className="store-cart-empty">
          <span aria-hidden="true">DZ</span>
          <h2>Un peu de place pour le prochain drip.</h2>
          <p>Ton panier est vide pour le moment.</p>
          <Link to="/shop" className="btn mt-6">Découvrir la collection</Link>
        </section>
      ) : (
        <div className="store-cart-layout">
          <section aria-label="Articles sélectionnés" className="store-cart-items">
            {cart.items.map((item) => (
              <article className="store-cart-item" key={item.variantId}>
                <Link to={`/products/${item.productSlug}`} className="store-cart-image">
                  {item.imageUrl ? <img src={item.imageUrl} alt="" /> : <span>DRIP<br />ZONE</span>}
                </Link>
                <div className="store-cart-item-copy">
                  <p className="font-impact text-[10px] uppercase tracking-[0.16em] text-ink/50">{item.sku}</p>
                  <h2 className="font-display text-2xl">{item.productName}</h2>
                  <p className="mt-1 text-xs text-ink/60">{[item.size && `Taille ${item.size}`, item.color].filter(Boolean).join(' · ') || 'Variante standard'}</p>
                  {item.preorder && <span className="store-cart-preorder">SUR COMMANDE</span>}
                  <div className="store-cart-controls">
                    <label className="text-xs text-ink/60">Quantité
                      <select value={item.quantity} onChange={(event) => cart.setQuantity(item.variantId, Number(event.target.value))}>
                        {Array.from({ length: 10 }, (_, index) => <option value={index + 1} key={index}>{index + 1}</option>)}
                      </select>
                    </label>
                    <button type="button" onClick={() => cart.removeItem(item.variantId)}>Retirer</button>
                  </div>
                </div>
                <strong className="store-cart-price">{formatXof(item.unitPriceXof * item.quantity)}</strong>
              </article>
            ))}
            <button type="button" className="store-cart-clear" onClick={cart.clear}>Vider le panier</button>
          </section>
          <aside className="store-cart-summary">
            <p className="font-impact text-[10px] uppercase tracking-[0.18em] text-ink/50">RÉCAPITULATIF</p>
            <div className="store-cart-summary-row"><span>Sous-total produits</span><strong>{formatXof(cart.subtotal)}</strong></div>
            <div className="store-cart-summary-row"><span>Livraison</span><span>À confirmer selon ta zone</span></div>
            <p className="store-cart-delivery-note">Aucun retrait en boutique. L’adresse de livraison sera demandée à l’étape suivante.</p>
            <Link to="/checkout" className="btn mt-6 w-full">Continuer vers la livraison <span aria-hidden="true">↗</span></Link>
            <Link to="/shop" className="store-cart-back">Continuer le shopping</Link>
          </aside>
        </div>
      )}
    </main>
  )
}
