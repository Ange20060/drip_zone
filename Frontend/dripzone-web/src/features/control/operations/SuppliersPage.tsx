import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/auth-context'
import { controlApi, type AdminProduct, type AdminSupplier } from '../../../services/control'
import { ControlEmpty, ControlError, ControlField, ControlLoading, ControlModal, ControlPagination } from '../shared'
import { formatXof } from '../format'

const blankSupplier: AdminSupplier = {
  id: 0, name: '', contact_name: null, phone: null, email: null,
  address: null, country: null, notes: null, is_active: true,
}

export function SuppliersPage() {
  const { token } = useAuth()
  const client = useQueryClient()
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<AdminSupplier | null>(null)
  const [tariffFor, setTariffFor] = useState<AdminSupplier | null>(null)
  const [error, setError] = useState('')
  const suppliers = useQuery({
    queryKey: ['control', 'suppliers', query, page],
    queryFn: ({ signal }) => controlApi.suppliers(token!, { q: query || undefined, page }, signal),
    enabled: Boolean(token),
  })
  const supplierDetails = useQuery({
    queryKey: ['control', 'supplier', tariffFor?.id],
    queryFn: ({ signal }) => controlApi.supplier(token!, tariffFor!.id, signal),
    enabled: Boolean(token && tariffFor),
  })
  const products = useQuery({
    queryKey: ['control', 'products', 'supplier-tariffs'],
    queryFn: ({ signal }) => controlApi.products(token!, {}, signal),
    enabled: Boolean(token && tariffFor),
  })
  const save = useMutation({
    mutationFn: (data: Omit<AdminSupplier, 'id' | 'purchase_orders_count'>) =>
      controlApi.saveSupplier(token!, data, editing?.id || undefined),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ['control', 'suppliers'] }); setEditing(null); setError('') },
    onError: (cause: Error) => setError(cause.message),
  })
  const remove = useMutation({
    mutationFn: (id: number) => controlApi.deleteSupplier(token!, id),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ['control', 'suppliers'] }); await client.invalidateQueries({ queryKey: ['control', 'overview'] }) },
    onError: (cause: Error) => setError(cause.message),
  })
  const saveTariff = useMutation({
    mutationFn: (data: { variant_id: number; supplier_sku?: string; unit_cost_xof: number; lead_days?: number }) =>
      controlApi.upsertSupplierProduct(token!, tariffFor!.id, data),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ['control', 'supplier', tariffFor?.id] }); setError('') },
    onError: (cause: Error) => setError(cause.message),
  })
  const removeTariff = useMutation({
    mutationFn: (id: number) => controlApi.deleteSupplierProduct(token!, tariffFor!.id, id),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ['control', 'supplier', tariffFor?.id] }); setError('') },
    onError: (cause: Error) => setError(cause.message),
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const nullable = (key: string) => String(form.get(key) ?? '').trim() || null
    save.mutate({
      name: String(form.get('name')).trim(),
      contact_name: nullable('contact_name'),
      phone: nullable('phone'),
      email: nullable('email'),
      address: nullable('address'),
      country: nullable('country'),
      notes: nullable('notes'),
      is_active: form.get('is_active') === 'on',
    })
  }

  function submitTariff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const supplierSku = String(form.get('supplier_sku') || '').trim()
    const leadDays = String(form.get('lead_days') || '')
    saveTariff.mutate({
      variant_id: Number(form.get('variant_id')),
      supplier_sku: supplierSku || undefined,
      unit_cost_xof: Number(form.get('unit_cost_xof')),
      lead_days: leadDays ? Number(leadDays) : undefined,
    })
  }

  const tariffVariants = (products.data?.data ?? []).flatMap((product: AdminProduct) => product.variants.map((variant) => ({
    id: variant.id,
    label: `${product.name} · ${variant.sku} · ${[variant.size, variant.color].filter(Boolean).join(' / ')}`,
  })))

  return (
    <div className="control-module">
      <section className="control-module-intro">
        <div><p className="control-eyebrow">OPÉRATIONS / PARTENAIRES</p><h2>Fournisseurs</h2><p>Coordonnées, statut et activité des partenaires d’approvisionnement.</p></div>
        <button className="control-button" type="button" onClick={() => { setEditing(blankSupplier); setError('') }}>Ajouter un fournisseur <span>+</span></button>
      </section>
      <div className="control-list-toolbar">
        <label className="control-search"><span aria-hidden="true">⌕</span><input aria-label="Rechercher un fournisseur" value={query} placeholder="Nom du fournisseur…" onChange={(event) => { setQuery(event.target.value); setPage(1) }} /></label>
      </div>
      {error && !editing && !tariffFor && <p className="control-inline-error" role="alert">{error}</p>}
      {suppliers.isPending ? <ControlLoading /> : suppliers.isError ? <ControlError message={suppliers.error.message} retry={() => suppliers.refetch()} /> : (
        <section className="control-panel control-table-panel">
          {suppliers.data.data.length === 0 ? <ControlEmpty title={query ? 'Aucun résultat' : 'Aucun fournisseur'} detail={query ? 'Essaie un autre nom.' : 'Ajoute un partenaire pour créer des bons d’achat.'} /> : (
            <div className="control-table-scroll"><table className="control-table">
              <thead><tr><th>Fournisseur</th><th>Contact</th><th>Coordonnées</th><th>Bons d’achat</th><th>État</th><th>Actions</th></tr></thead>
              <tbody>{suppliers.data.data.map((supplier) => (
                <tr key={supplier.id}>
                  <td><strong>{supplier.name}</strong><small className="control-table-subtext">{[supplier.country, supplier.address].filter(Boolean).join(' · ') || '—'}</small></td>
                  <td>{supplier.contact_name || '—'}</td>
                  <td>{supplier.email || supplier.phone || '—'}{supplier.email && supplier.phone && <small className="control-table-subtext">{supplier.phone}</small>}</td>
                  <td>{supplier.purchase_orders_count ?? 0}</td>
                  <td><span className={`control-status-chip${supplier.is_active ? ' is-active' : ''}`}>{supplier.is_active ? 'Actif' : 'Désactivé'}</span></td>
                  <td className="control-row-actions">
                    <button type="button" onClick={() => { setEditing(supplier); setError('') }}>Modifier</button>
                    <button type="button" onClick={() => { setTariffFor(supplier); setError('') }}>Tarifs</button>
                    <button type="button" className="is-danger" onClick={() => {
                      if (window.confirm(`Supprimer « ${supplier.name} » ? Les fournisseurs avec des bons doivent être désactivés.`)) remove.mutate(supplier.id)
                    }}>Supprimer</button>
                  </td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
          <ControlPagination page={suppliers.data.meta.current_page} lastPage={suppliers.data.meta.last_page} onChange={setPage} />
        </section>
      )}
      {editing && (
        <ControlModal title={editing.id ? 'Modifier le fournisseur' : 'Nouveau fournisseur'} eyebrow="OPÉRATIONS / FOURNISSEURS" onClose={() => setEditing(null)}>
          <form className="control-form" onSubmit={submit}>
            <ControlField label="Nom de l’entreprise"><input name="name" required maxLength={150} defaultValue={editing.name} /></ControlField>
            <div className="control-form-grid">
              <ControlField label="Contact"><input name="contact_name" maxLength={120} defaultValue={editing.contact_name ?? ''} /></ControlField>
              <ControlField label="Téléphone"><input name="phone" type="tel" maxLength={30} defaultValue={editing.phone ?? ''} /></ControlField>
            </div>
            <div className="control-form-grid">
              <ControlField label="E-mail"><input name="email" type="email" maxLength={255} defaultValue={editing.email ?? ''} /></ControlField>
              <ControlField label="Pays"><input name="country" maxLength={60} defaultValue={editing.country ?? ''} /></ControlField>
            </div>
            <ControlField label="Adresse"><input name="address" maxLength={255} defaultValue={editing.address ?? ''} /></ControlField>
            <ControlField label="Notes"><textarea name="notes" rows={3} maxLength={2000} defaultValue={editing.notes ?? ''} /></ControlField>
            <label className="control-checkbox"><input type="checkbox" name="is_active" defaultChecked={editing.is_active} /> Fournisseur actif</label>
            {error && <p className="control-inline-error" role="alert">{error}</p>}
            <div className="control-form-actions"><button type="button" className="control-button control-button-quiet" onClick={() => setEditing(null)}>Annuler</button><button className="control-button" disabled={save.isPending}>{save.isPending ? 'Enregistrement…' : 'Enregistrer'}</button></div>
          </form>
        </ControlModal>
      )}
      {tariffFor && (
        <ControlModal title={`Tarifs · ${tariffFor.name}`} eyebrow="OPÉRATIONS / FOURNISSEURS" onClose={() => setTariffFor(null)}>
          {supplierDetails.isPending || products.isPending ? <ControlLoading rows={3} /> : supplierDetails.isError || products.isError
            ? <ControlError message={supplierDetails.error?.message ?? products.error?.message ?? 'Impossible de charger les tarifs.'} retry={() => { supplierDetails.refetch(); products.refetch() }} />
            : <>
              {(supplierDetails.data.products ?? []).length === 0 ? <p className="control-form-note">Aucun tarif défini. Les prix peuvent aussi être saisis directement dans un bon d’achat.</p> : (
                <div className="control-variant-list">
                  {supplierDetails.data.products.map((tariff) => (
                    <div key={tariff.id}><span><strong>{tariff.variant.product.name} · {tariff.variant.sku}</strong><small>{formatXof(tariff.unit_cost_xof)}{tariff.lead_days ? ` · ${tariff.lead_days} jours` : ''}{tariff.supplier_sku ? ` · Réf. ${tariff.supplier_sku}` : ''}</small></span>
                      <button type="button" className="is-danger" onClick={() => {
                        if (window.confirm('Retirer ce tarif fournisseur ?')) removeTariff.mutate(tariff.id)
                      }}>Retirer</button>
                    </div>
                  ))}
                </div>
              )}
              <form className="control-form" onSubmit={submitTariff}>
                <div className="control-form-section"><span>AJOUTER / METTRE À JOUR UN TARIF</span></div>
                <ControlField label="Variante"><select name="variant_id" required defaultValue=""><option value="" disabled>Choisir une variante…</option>{tariffVariants.map((variant) => <option value={variant.id} key={variant.id}>{variant.label}</option>)}</select></ControlField>
                <div className="control-form-grid">
                  <ControlField label="Coût unitaire (XOF)"><input name="unit_cost_xof" type="number" min={0} max={100000000} required /></ControlField>
                  <ControlField label="Délai (jours)"><input name="lead_days" type="number" min={1} max={365} /></ControlField>
                </div>
                <ControlField label="SKU fournisseur"><input name="supplier_sku" maxLength={64} /></ControlField>
                {error && <p className="control-inline-error" role="alert">{error}</p>}
                <div className="control-form-actions"><button type="button" className="control-button control-button-quiet" onClick={() => setTariffFor(null)}>Fermer</button><button className="control-button" disabled={saveTariff.isPending}>{saveTariff.isPending ? 'Enregistrement…' : 'Enregistrer le tarif'}</button></div>
              </form>
            </>}
        </ControlModal>
      )}
    </div>
  )
}

