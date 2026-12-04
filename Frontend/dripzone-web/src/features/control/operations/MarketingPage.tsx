import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/auth-context'
import { controlApi, type PromoCode, type PromoCodeInput } from '../../../services/control'
import { formatXof } from '../format'
import { ControlEmpty, ControlError, ControlField, ControlLoading, ControlModal, ControlPagination } from '../shared'

function localDateTime(value: string | null) {
  if (!value) return ''
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

export function MarketingPage() {
  const { token } = useAuth()
  const client = useQueryClient()
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<PromoCode | null>(null)
  const [error, setError] = useState('')
  const codes = useQuery({
    queryKey: ['control', 'promo-codes', query, page],
    queryFn: ({ signal }) => controlApi.promoCodes(token!, { q: query || undefined, page }, signal),
    enabled: Boolean(token),
  })
  const save = useMutation({
    mutationFn: (data: PromoCodeInput) => controlApi.savePromoCode(token!, data, editing?.id),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['control', 'promo-codes'] })
      setEditing(null)
      setError('')
    },
    onError: (cause: Error) => setError(cause.message),
  })
  const remove = useMutation({
    mutationFn: (id: number) => controlApi.deletePromoCode(token!, id),
    onSuccess: () => client.invalidateQueries({ queryKey: ['control', 'promo-codes'] }),
    onError: (cause: Error) => setError(cause.message),
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const type = String(form.get('type')) as PromoCodeInput['type']
    const start = String(form.get('starts_at') ?? '')
    const end = String(form.get('ends_at') ?? '')
    const minimum = String(form.get('minimum_subtotal_xof') ?? '')
    const limit = String(form.get('usage_limit') ?? '')
    save.mutate({
      code: String(form.get('code')).trim().toUpperCase(),
      type,
      value: Number(form.get('value')),
      minimum_subtotal_xof: minimum ? Number(minimum) : null,
      usage_limit: limit ? Number(limit) : null,
      starts_at: start ? new Date(start).toISOString() : null,
      ends_at: end ? new Date(end).toISOString() : null,
      is_active: form.get('is_active') === 'on',
    })
  }

  return (
    <div className="control-module">
      <section className="control-module-intro">
        <div><p className="control-eyebrow">ÉDITORIAL / OFFRES</p><h2>Codes promo</h2><p>Une remise par commande, appliquée et recalculée côté serveur au checkout.</p></div>
        <button className="control-button" type="button" onClick={() => { setEditing({ id: 0, code: '', type: 'percentage', value: 10, minimum_subtotal_xof: null, usage_limit: null, used_count: 0, starts_at: null, ends_at: null, is_active: true, created_at: '' }); setError('') }}>Créer un code <span>+</span></button>
      </section>
      {error && !editing && <p className="control-inline-error" role="alert">{error}</p>}
      <div className="control-list-toolbar"><label className="control-search"><span aria-hidden="true">⌕</span><input aria-label="Rechercher un code promo" value={query} placeholder="Code promo…" onChange={(event) => { setQuery(event.target.value); setPage(1) }} /></label></div>
      {codes.isPending ? <ControlLoading /> : codes.isError ? <ControlError message={codes.error.message} retry={() => codes.refetch()} /> : (
        <section className="control-panel control-table-panel">
          {codes.data.data.length === 0 ? <ControlEmpty title="Aucun code promo" detail="Crée une remise pour l’afficher au checkout." /> : (
            <div className="control-table-scroll"><table className="control-table">
              <thead><tr><th>Code</th><th>Remise</th><th>Minimum</th><th>Utilisations</th><th>Validité</th><th>État</th><th>Actions</th></tr></thead>
              <tbody>{codes.data.data.map((promo) => (
                <tr key={promo.id}>
                  <td><strong className="control-promo-code">{promo.code}</strong></td>
                  <td>{promo.type === 'percentage' ? `${promo.value}%` : formatXof(promo.value)}</td>
                  <td>{promo.minimum_subtotal_xof === null ? 'Aucun' : formatXof(promo.minimum_subtotal_xof)}</td>
                  <td>{promo.used_count}{promo.usage_limit === null ? ' / ∞' : ` / ${promo.usage_limit}`}</td>
                  <td>{promo.starts_at ? new Date(promo.starts_at).toLocaleDateString('fr-FR') : 'Dès maintenant'}<span className="control-table-subtext">{promo.ends_at ? `Jusqu’au ${new Date(promo.ends_at).toLocaleDateString('fr-FR')}` : 'Sans date de fin'}</span></td>
                  <td><span className={`control-status-chip${promo.is_active ? ' is-active' : ''}`}>{promo.is_active ? 'Actif' : 'Désactivé'}</span></td>
                  <td className="control-row-actions"><button type="button" onClick={() => { setEditing(promo); setError('') }}>Modifier</button><button type="button" className="is-danger" onClick={() => {
                    if (window.confirm(`Désactiver ou supprimer le code ${promo.code} ?`)) remove.mutate(promo.id)
                  }}>Désactiver</button></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
          <ControlPagination page={codes.data.meta.current_page} lastPage={codes.data.meta.last_page} onChange={setPage} />
        </section>
      )}
      {editing && (
        <ControlModal title={editing.id ? `Modifier ${editing.code}` : 'Nouveau code promo'} eyebrow="MARKETING / REMISES" onClose={() => setEditing(null)}>
          <form className="control-form" onSubmit={submit}>
            <ControlField label="Code"><input name="code" required minLength={3} maxLength={32} pattern="[A-Za-z0-9-]+" defaultValue={editing.code} onChange={(event) => { event.currentTarget.value = event.currentTarget.value.toUpperCase() }} /></ControlField>
            <div className="control-form-grid">
              <ControlField label="Type de remise"><select name="type" defaultValue={editing.type}><option value="percentage">Pourcentage</option><option value="fixed">Montant fixe (XOF)</option></select></ControlField>
              <ControlField label="Valeur"><input name="value" type="number" min={1} max={100000000} required defaultValue={editing.value} /></ControlField>
              <ControlField label="Minimum panier (XOF)"><input name="minimum_subtotal_xof" type="number" min={0} defaultValue={editing.minimum_subtotal_xof ?? ''} /></ControlField>
              <ControlField label="Limite d’utilisations"><input name="usage_limit" type="number" min={1} defaultValue={editing.usage_limit ?? ''} /></ControlField>
              <ControlField label="Valide à partir de"><input name="starts_at" type="datetime-local" defaultValue={localDateTime(editing.starts_at)} /></ControlField>
              <ControlField label="Expire le"><input name="ends_at" type="datetime-local" defaultValue={localDateTime(editing.ends_at)} /></ControlField>
            </div>
            <label className="control-checkbox"><input type="checkbox" name="is_active" defaultChecked={editing.is_active} /> Code actif</label>
            <p className="control-form-note">Le pourcentage est limité à 100 %. Le total ne peut pas devenir négatif et un code ne peut être utilisé qu’une fois par commande.</p>
            {error && <p className="control-inline-error" role="alert">{error}</p>}
            <div className="control-form-actions"><button type="button" className="control-button control-button-quiet" onClick={() => setEditing(null)}>Annuler</button><button className="control-button" disabled={save.isPending}>{save.isPending ? 'Enregistrement…' : 'Enregistrer'}</button></div>
          </form>
        </ControlModal>
      )}
    </div>
  )
}
