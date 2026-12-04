import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/auth-context'
import { controlApi, type AdminBrand, type AdminCategory, type AdminProduct, type AdminVariant, type ProductInput } from '../../../services/control'
import { ControlEmpty, ControlError, ControlField, ControlLoading, ControlModal, ControlPagination } from '../shared'

interface ProductForm {
  product: ProductInput
  image: File | null
}

export function ProductsPage() {
  const { token } = useAuth()
  const client = useQueryClient()
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<AdminProduct | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [variantFor, setVariantFor] = useState<AdminProduct | null>(null)
  const [variantEditing, setVariantEditing] = useState<AdminVariant | null>(null)
  const [error, setError] = useState('')
  const products = useQuery({
    queryKey: ['control', 'products', query, page],
    queryFn: ({ signal }) => controlApi.products(token!, { q: query || undefined, page }, signal),
    enabled: Boolean(token),
  })
  const updateVariant = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<AdminVariant> }) => controlApi.updateVariant(token!, id, data),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['control', 'products'] })
      if (variantFor) {
        const fresh = await controlApi.products(token!, { q: query || undefined, page })
        setVariantFor(fresh.data.find((product) => product.id === variantFor.id) ?? variantFor)
      }
      setVariantEditing(null)
      setError('')
    },
    onError: (cause: Error) => setError(cause.message),
  })
  const brands = useQuery({ queryKey: ['control', 'brands'], queryFn: ({ signal }) => controlApi.brands(token!, signal), enabled: Boolean(token) })
  const categories = useQuery({ queryKey: ['control', 'categories'], queryFn: ({ signal }) => controlApi.categories(token!, signal), enabled: Boolean(token) })

  const save = useMutation({
    mutationFn: async ({ product, image }: ProductForm) => {
      const saved = editing && !isCreating
        ? await controlApi.updateProduct(token!, editing.id, product)
        : await controlApi.createProduct(token!, { ...product, variants: product.variants })
      if (image) {
        const media = await controlApi.uploadMedia(token!, image, product.name)
        await controlApi.attachProductImage(token!, saved.id, { media_id: media.id, alt: product.name })
      }
      return saved
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['control', 'products'] })
      await client.invalidateQueries({ queryKey: ['control', 'overview'] })
      setEditing(null)
      setIsCreating(false)
      setError('')
    },
    onError: (cause: Error) => setError(cause.message),
  })
  const remove = useMutation({
    mutationFn: (id: number) => controlApi.deleteProduct(token!, id),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ['control', 'products'] }); await client.invalidateQueries({ queryKey: ['control', 'overview'] }) },
    onError: (cause: Error) => setError(cause.message),
  })
  const addVariant = useMutation({
    mutationFn: (variant: {
      sku: string; size: string | null; color: string | null; price_xof: number; cost_xof: number | null; is_active: boolean
    }) => controlApi.createVariant(token!, variantFor!.id, variant),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ['control', 'products'] }); setVariantFor(null); setError('') },
    onError: (cause: Error) => setError(cause.message),
  })
  const toggleVariant = useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) => controlApi.updateVariant(token!, id, { is_active: active }),
    onSuccess: async (_data, variables) => {
      await client.invalidateQueries({ queryKey: ['control', 'products'] })
      setVariantFor((product) => product ? {
        ...product,
        variants: product.variants.map((variant) => variant.id === variables.id ? { ...variant, is_active: variables.active } : variant),
      } : null)
    },
    onError: (cause: Error) => setError(cause.message),
  })
  const detachImage = useMutation({
    mutationFn: (imageId: number) => controlApi.detachProductImage(token!, imageId),
    onSuccess: async (_result, imageId) => {
      await client.invalidateQueries({ queryKey: ['control', 'products'] })
      if (editing) setEditing({ ...editing, images: editing.images?.filter((image) => image.id !== imageId) })
    },
    onError: (cause: Error) => setError(cause.message),
  })

  function submitProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const published = form.get('published') === 'on'
    const product: ProductForm['product'] = {
      name: String(form.get('name')).trim(),
      slug: String(form.get('slug')).trim(),
      description: String(form.get('description')).trim(),
      brand_id: Number(form.get('brand_id')),
      category_id: Number(form.get('category_id')),
      is_active: form.get('is_active') === 'on',
      is_featured: form.get('is_featured') === 'on',
      published_at: published ? editing?.published_at ?? new Date().toISOString() : null,
    }
    if (isCreating) {
      product.variants = [{
        size: String(form.get('size')).trim() || null,
        color: String(form.get('color')).trim() || null,
        price_xof: Number(form.get('price_xof')),
        cost_xof: form.get('cost_xof') ? Number(form.get('cost_xof')) : null,
        is_active: true,
        is_preorderable: false,
        preorder_lead_days: null,
      }]
    }
    const imageValue = form.get('image')
    save.mutate({ product, image: imageValue instanceof File && imageValue.size > 0 ? imageValue : null })
  }

  function submitVariant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    addVariant.mutate({
      sku: String(form.get('sku')).trim(),
      size: String(form.get('size')).trim() || null,
      color: String(form.get('color')).trim() || null,
      price_xof: Number(form.get('price_xof')),
      cost_xof: form.get('cost_xof') ? Number(form.get('cost_xof')) : null,
      is_active: true,
    })
  }

  function submitVariantEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!variantEditing) return
    const form = new FormData(event.currentTarget)
    const preorderable = form.get('is_preorderable') === 'on'
    updateVariant.mutate({
      id: variantEditing.id,
      data: {
        sku: String(form.get('sku')).trim(),
        size: String(form.get('size')).trim() || null,
        color: String(form.get('color')).trim() || null,
        price_xof: Number(form.get('price_xof')),
        cost_xof: form.get('cost_xof') ? Number(form.get('cost_xof')) : null,
        is_active: form.get('is_active') === 'on',
        is_preorderable: preorderable,
        preorder_lead_days: preorderable ? Number(form.get('preorder_lead_days')) : null,
      },
    })
  }

  const brandList: AdminBrand[] = brands.data?.data ?? []
  const categoryList: AdminCategory[] = categories.data?.data ?? []
  const referenceDataLoading = brands.isPending || categories.isPending

  return (
    <div className="control-module">
      <section className="control-module-intro">
        <div><p className="control-eyebrow">CATALOGUE / ASSORTIMENT</p><h2>Produits</h2><p>Fiches, variantes, prix et visuels de la boutique.</p></div>
        <button className="control-button" type="button" onClick={() => { setError(''); setEditing(null); setIsCreating(true) }}>Créer un produit <span>+</span></button>
      </section>
      <div className="control-list-toolbar">
        <label className="control-search"><span aria-hidden="true">⌕</span><input aria-label="Rechercher un produit" value={query} placeholder="Nom du produit…" onChange={(event) => { setQuery(event.target.value); setPage(1) }} /></label>
      </div>
      {error && !editing && !isCreating && !variantFor && <p className="control-inline-error" role="alert">{error}</p>}
      {products.isPending ? <ControlLoading /> : products.isError ? <ControlError message={products.error.message} retry={() => products.refetch()} /> : (
        <section className="control-panel control-table-panel">
          {products.data.data.length === 0 ? <ControlEmpty title={query ? 'Aucun résultat' : 'Aucun produit'} detail={query ? 'Essaie un autre terme.' : 'Crée une fiche pour publier ton premier produit.'} /> : (
            <div className="control-table-scroll"><table className="control-table">
              <thead><tr><th>Produit</th><th>Marque / catégorie</th><th>Variantes</th><th>Prix</th><th>État</th><th>Actions</th></tr></thead>
              <tbody>{products.data.data.map((product) => {
                const price = product.variants.length ? Math.min(...product.variants.map((variant) => variant.price_xof)) : null
                return (
                  <tr key={product.id}>
                    <td><div className="control-product-cell">
                      {product.images?.[0]?.media?.urls?.thumb ? <img src={product.images[0].media.urls.thumb} alt="" /> : <span className="control-product-thumb">DZ</span>}
                      <span><strong>{product.name}</strong><small className="control-table-subtext">{product.slug}</small></span>
                    </div></td>
                    <td>{product.brand?.name ?? '—'}<small className="control-table-subtext">{product.category?.name ?? '—'}</small></td>
                    <td>{product.variants.length}</td><td>{price === null ? '—' : `${price.toLocaleString('fr-FR')} XOF`}</td>
                    <td><span className={`control-status-chip${product.is_active ? ' is-active' : ''}`}>{!product.is_active ? 'Désactivé' : product.published_at ? 'Publié' : 'Brouillon'}</span></td>
                    <td className="control-row-actions">
                      <button type="button" onClick={() => { setIsCreating(false); setEditing(product); setError('') }}>Modifier</button>
                      <button type="button" onClick={() => { setVariantFor(product); setError('') }}>Variantes</button>
                      <button type="button" className="is-danger" onClick={() => {
                        if (window.confirm(`Archiver « ${product.name} » ?`)) remove.mutate(product.id)
                      }}>Archiver</button>
                    </td>
                  </tr>
                )
              })}</tbody>
            </table></div>
          )}
          {variantEditing && (
            <ControlModal title={`Modifier ${variantEditing.sku}`} eyebrow="CATALOGUE / VARIANTES" onClose={() => setVariantEditing(null)}>
              <form className="control-form" onSubmit={submitVariantEdit}>
                <div className="control-form-grid">
                  <ControlField label="SKU"><input name="sku" required maxLength={64} pattern="[A-Za-z0-9._-]+" defaultValue={variantEditing.sku} /></ControlField>
                  <ControlField label="Taille"><input name="size" maxLength={20} defaultValue={variantEditing.size ?? ''} /></ControlField>
                </div>
                <div className="control-form-grid">
                  <ControlField label="Couleur"><input name="color" maxLength={40} defaultValue={variantEditing.color ?? ''} /></ControlField>
                  <ControlField label="Prix de vente (XOF)"><input name="price_xof" type="number" min={1} max={100000000} required defaultValue={variantEditing.price_xof} /></ControlField>
                </div>
                <ControlField label="Coût d'achat (XOF)"><input name="cost_xof" type="number" min={0} max={100000000} defaultValue={variantEditing.cost_xof ?? ''} /></ControlField>
                <label className="control-checkbox"><input type="checkbox" name="is_preorderable" defaultChecked={variantEditing.is_preorderable} /> Précommande autorisée</label>
                <ControlField label="Délai de précommande (jours)"><input name="preorder_lead_days" type="number" min={1} max={365} defaultValue={variantEditing.preorder_lead_days ?? ''} /></ControlField>
                <label className="control-checkbox"><input type="checkbox" name="is_active" defaultChecked={variantEditing.is_active} /> Variante active</label>
                {updateVariant.isError && <p className="control-inline-error" role="alert">{updateVariant.error.message}</p>}
                <div className="control-form-actions"><button type="button" className="control-button control-button-quiet" onClick={() => setVariantEditing(null)}>Annuler</button><button className="control-button" disabled={updateVariant.isPending}>{updateVariant.isPending ? 'Enregistrement…' : 'Enregistrer la variante'}</button></div>
              </form>
            </ControlModal>
          )}
          <ControlPagination page={products.data.meta.current_page} lastPage={products.data.meta.last_page} onChange={setPage} />
        </section>
      )}
      {(editing || isCreating) && (
        <ControlModal title={editing ? 'Modifier le produit' : 'Créer un produit'} eyebrow="CATALOGUE / PRODUITS" onClose={() => { setEditing(null); setIsCreating(false) }}>
          {referenceDataLoading ? <ControlLoading rows={2} /> : brands.isError || categories.isError
            ? <ControlError message={brands.error?.message ?? categories.error?.message ?? 'Références indisponibles'} retry={() => { brands.refetch(); categories.refetch() }} />
            : (
              <form className="control-form" onSubmit={submitProduct}>
                <ControlField label="Nom du produit"><input name="name" required maxLength={180} defaultValue={editing?.name ?? ''} /></ControlField>
                <ControlField label="Slug" hint="Laisse vide pour le générer à partir du nom."><input name="slug" maxLength={200} pattern="[a-z0-9-]*" defaultValue={editing?.slug ?? ''} /></ControlField>
                <div className="control-form-grid">
                  <ControlField label="Marque">
                    {brandList.length === 0 ? (
                      <div className="control-reference-empty">
                        <span>Aucune marque enregistrée.</span>
                        <Link to="/control/brands">Ajouter une marque <span aria-hidden="true">↗</span></Link>
                      </div>
                    ) : (
                      <select name="brand_id" required defaultValue={editing?.brand_id || ''}>
                        <option value="" disabled>Choisir une marque…</option>
                        {brandList.map((brand) => <option value={brand.id} key={brand.id}>{brand.name}</option>)}
                      </select>
                    )}
                  </ControlField>
                  <ControlField label="Catégorie">
                    {categoryList.length === 0 ? (
                      <div className="control-reference-empty">
                        <span>Aucune catégorie enregistrée.</span>
                        <Link to="/control/categories">Ajouter une catégorie <span aria-hidden="true">↗</span></Link>
                      </div>
                    ) : (
                      <select name="category_id" required defaultValue={editing?.category_id || ''}>
                        <option value="" disabled>Choisir une catégorie…</option>
                        {categoryList.map((category) => <option value={category.id} key={category.id}>{category.parent_id ? '↳ ' : ''}{category.name}</option>)}
                      </select>
                    )}
                  </ControlField>
                </div>
                <ControlField label="Description"><textarea name="description" rows={3} maxLength={5000} defaultValue={editing?.description ?? ''} /></ControlField>
                {isCreating && <>
                  <div className="control-form-section"><span>VARIANTE INITIALE</span></div>
                  <p className="control-form-note">Le SKU de cette variante sera généré automatiquement à l’enregistrement.</p>
                  <div className="control-form-grid">
                    <ControlField label="Taille"><input name="size" maxLength={20} /></ControlField>
                    <ControlField label="Couleur"><input name="color" maxLength={40} /></ControlField>
                  </div>
                  <div className="control-form-grid">
                    <ControlField label="Prix de vente (XOF)"><input name="price_xof" type="number" min={1} max={100000000} required /></ControlField>
                    <ControlField label="Coût d'achat (XOF)"><input name="cost_xof" type="number" min={0} max={100000000} /></ControlField>
                  </div>
                </>}
                <ControlField label="Image principale" hint="JPEG, PNG ou WebP ; les dimensions et le poids sont vérifiés par le serveur."><input name="image" type="file" accept="image/jpeg,image/png,image/webp" /></ControlField>
                {editing?.images?.length ? <div className="control-image-list">{editing.images.map((image) => (
                  <div key={image.id}>{image.media?.urls?.thumb && <img src={image.media.urls.thumb} alt={image.alt ?? ''} />}<span>{image.media?.original_name ?? image.alt ?? 'Image produit'}</span><button type="button" className="is-danger" disabled={detachImage.isPending} onClick={() => {
                    if (window.confirm('Retirer cette image du produit ? Le fichier restera dans la médiathèque.')) detachImage.mutate(image.id)
                  }}>Retirer</button></div>
                ))}</div> : null}
                <div className="control-form-section"><span>PUBLICATION</span></div>
                <div className="control-checkbox-stack">
                  <label className="control-checkbox"><input type="checkbox" name="is_active" defaultChecked={editing?.is_active ?? true} /> Produit actif</label>
                  <label className="control-checkbox"><input type="checkbox" name="published" defaultChecked={Boolean(editing?.published_at)} /> Publié sur la boutique</label>
                  <label className="control-checkbox"><input type="checkbox" name="is_featured" defaultChecked={editing?.is_featured ?? false} /> Mise en avant</label>
                </div>
                {error && <p className="control-inline-error" role="alert">{error}</p>}
                <div className="control-form-actions"><button type="button" className="control-button control-button-quiet" onClick={() => { setEditing(null); setIsCreating(false) }}>Annuler</button><button className="control-button" disabled={save.isPending || brandList.length === 0 || categoryList.length === 0}>{save.isPending ? 'Enregistrement…' : 'Enregistrer le produit'}</button></div>
              </form>
            )}
        </ControlModal>
      )}
      {variantFor && (
        <ControlModal title={`Variantes · ${variantFor.name}`} eyebrow="CATALOGUE / VARIANTES" onClose={() => setVariantFor(null)}>
          <div className="control-variant-list">
            {variantFor.variants.map((variant) => (
              <div key={variant.id}><span><strong>{variant.sku}</strong><small>{[variant.size, variant.color].filter(Boolean).join(' · ') || 'Variante standard'} · {variant.price_xof.toLocaleString('fr-FR')} XOF · {variant.is_active ? 'Active' : 'Désactivée'}</small></span>
                <button type="button" className="control-button control-button-quiet" onClick={() => setVariantEditing(variant)}>Modifier</button>
                <button type="button" className="control-button control-button-quiet" disabled={toggleVariant.isPending} onClick={() => toggleVariant.mutate({ id: variant.id, active: !variant.is_active })}>{variant.is_active ? 'Désactiver' : 'Réactiver'}</button>
              </div>
            ))}
          </div>
          <form className="control-form" onSubmit={submitVariant}>
            <div className="control-form-section"><span>AJOUTER UNE VARIANTE</span></div>
            <div className="control-form-grid">
              <ControlField label="SKU"><input name="sku" required maxLength={64} pattern="[A-Za-z0-9._-]+" /></ControlField>
              <ControlField label="Taille"><input name="size" maxLength={20} /></ControlField>
            </div>
            <div className="control-form-grid">
              <ControlField label="Couleur"><input name="color" maxLength={40} /></ControlField>
              <ControlField label="Prix de vente (XOF)"><input name="price_xof" type="number" min={1} max={100000000} required /></ControlField>
            </div>
            <ControlField label="Coût d'achat (XOF)"><input name="cost_xof" type="number" min={0} max={100000000} /></ControlField>
            {(error || toggleVariant.isError) && <p className="control-inline-error" role="alert">{error || toggleVariant.error?.message}</p>}
            <div className="control-form-actions"><button type="button" className="control-button control-button-quiet" onClick={() => setVariantFor(null)}>Fermer</button><button className="control-button" disabled={addVariant.isPending}>{addVariant.isPending ? 'Ajout…' : 'Ajouter la variante'}</button></div>
          </form>
        </ControlModal>
      )}
    </div>
  )
}
