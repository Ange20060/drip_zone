import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/auth-context'
import { controlApi, type DeliveryZone, type StoreSettings } from '../../../services/control'
import { formatXof } from '../format'
import { ControlError, ControlField, ControlLoading, ControlModal } from '../shared'

const emptyZone: Omit<DeliveryZone, 'id'> = {
  name: '',
  city: '',
  fee_xof: 0,
  is_active: true,
  notes: '',
}

export function SettingsPage() {
  const { token, user } = useAuth()
  const client = useQueryClient()
  const [editingZone, setEditingZone] = useState<DeliveryZone | null>(null)
  const [zoneError, setZoneError] = useState('')
  const [storeMessage, setStoreMessage] = useState('')
  const [passwordMessage, setPasswordMessage] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [storeError, setStoreError] = useState('')

  const settings = useQuery({
    queryKey: ['control', 'settings'],
    queryFn: ({ signal }) => controlApi.storeSettings(token!, signal),
    enabled: Boolean(token),
  })
  const updateStore = useMutation({
    mutationFn: (data: Omit<StoreSettings, 'id'>) => controlApi.updateStoreSettings(token!, data),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['control', 'settings'] })
      setStoreMessage('Les informations de la boutique ont été enregistrées.')
      setStoreError('')
    },
    onError: (cause: Error) => setStoreError(cause.message),
  })
  const saveZone = useMutation({
    mutationFn: (data: Omit<DeliveryZone, 'id'>) => controlApi.saveDeliveryZone(token!, data, editingZone?.id),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['control', 'settings'] })
      setEditingZone(null)
      setZoneError('')
    },
    onError: (cause: Error) => setZoneError(cause.message),
  })
  const deleteZone = useMutation({
    mutationFn: (id: number) => controlApi.deleteDeliveryZone(token!, id),
    onSuccess: () => client.invalidateQueries({ queryKey: ['control', 'settings'] }),
    onError: (cause: Error) => setZoneError(cause.message),
  })
  const updatePassword = useMutation({
    mutationFn: (data: { current_password: string; password: string; password_confirmation: string }) =>
      controlApi.updateOwnerPassword(token!, data),
    onSuccess: () => {
      setPasswordMessage('Mot de passe modifié. Les autres sessions ont été révoquées.')
      setPasswordError('')
      const form = document.getElementById('control-password-form') as HTMLFormElement | null
      form?.reset()
    },
    onError: (cause: Error) => setPasswordError(cause.message),
  })

  function submitStore(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    updateStore.mutate({
      store_name: String(form.get('store_name')).trim(),
      tagline: String(form.get('tagline')).trim(),
      phone: String(form.get('phone')).trim() || null,
      email: String(form.get('email')).trim() || null,
      address: String(form.get('address')).trim() || null,
    })
  }

  function submitZone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    saveZone.mutate({
      name: String(form.get('name')).trim(),
      city: String(form.get('city')).trim() || null,
      fee_xof: Number(form.get('fee_xof')),
      is_active: form.get('is_active') === 'on',
      notes: String(form.get('notes')).trim() || null,
    })
  }

  function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    updatePassword.mutate({
      current_password: String(form.get('current_password')),
      password: String(form.get('password')),
      password_confirmation: String(form.get('password_confirmation')),
    })
  }

  return (
    <div className="control-module">
      <section className="control-module-intro">
        <div><p className="control-eyebrow">SYSTÈME / CONFIGURATION</p><h2>Paramètres</h2><p>Informations publiques, zones de livraison et sécurité du compte propriétaire.</p></div>
      </section>
      {settings.isPending ? <ControlLoading rows={4} /> : settings.isError ? <ControlError message={settings.error.message} retry={() => settings.refetch()} /> : (
        <>
          <section className="control-panel control-settings-panel">
            <div className="control-panel-heading"><div><p className="control-eyebrow">BOUTIQUE / IDENTITÉ</p><h3>Informations de contact</h3></div></div>
            <form className="control-form" onSubmit={submitStore}>
              <div className="control-form-grid">
                <ControlField label="Nom boutique"><input name="store_name" required maxLength={120} defaultValue={settings.data.store.store_name} /></ControlField>
                <ControlField label="Signature"><input name="tagline" required maxLength={180} defaultValue={settings.data.store.tagline} /></ControlField>
                <ControlField label="Téléphone"><input name="phone" maxLength={30} defaultValue={settings.data.store.phone ?? ''} /></ControlField>
                <ControlField label="E-mail"><input name="email" type="email" maxLength={255} defaultValue={settings.data.store.email ?? ''} /></ControlField>
              </div>
              <ControlField label="Adresse"><textarea name="address" rows={2} maxLength={1000} defaultValue={settings.data.store.address ?? ''} /></ControlField>
              {storeError && <p className="control-inline-error" role="alert">{storeError}</p>}
              {storeMessage && <p className="control-success-message" role="status">{storeMessage}</p>}
              <div className="control-form-actions"><button className="control-button" disabled={updateStore.isPending}>{updateStore.isPending ? 'Enregistrement…' : 'Enregistrer la boutique'}</button></div>
            </form>
          </section>
          <section className="control-panel control-settings-panel">
            <div className="control-panel-heading"><div><p className="control-eyebrow">OPÉRATIONS / LIVRAISON</p><h3>Zones et frais indicatifs</h3></div><button type="button" className="control-button" onClick={() => { setEditingZone({ id: 0, ...emptyZone }); setZoneError('') }}>Ajouter une zone <span>+</span></button></div>
            <p className="control-form-note">Ces frais servent de référence à l’équipe. Ils ne sont pas ajoutés automatiquement au checkout; le montant reste confirmé avec le client avant encaissement.</p>
            {zoneError && !editingZone && <p className="control-inline-error" role="alert">{zoneError}</p>}
            {!settings.data.delivery_zones.length ? <p className="control-empty-state">Aucune zone configurée.</p> : (
              <div className="control-table-scroll"><table className="control-table">
                <thead><tr><th>Zone</th><th>Ville</th><th>Frais indicatifs</th><th>État</th><th>Actions</th></tr></thead>
                <tbody>{settings.data.delivery_zones.map((zone) => <tr key={zone.id}>
                  <td><strong>{zone.name}</strong>{zone.notes && <span className="control-table-subtext">{zone.notes}</span>}</td><td>{zone.city ?? '—'}</td><td>{formatXof(zone.fee_xof)}</td>
                  <td><span className={`control-status-chip${zone.is_active ? ' is-active' : ''}`}>{zone.is_active ? 'Active' : 'Inactive'}</span></td>
                  <td className="control-row-actions"><button type="button" onClick={() => { setEditingZone(zone); setZoneError('') }}>Modifier</button><button type="button" className="is-danger" onClick={() => { if (window.confirm(`Supprimer la zone « ${zone.name} » ?`)) deleteZone.mutate(zone.id) }}>Supprimer</button></td>
                </tr>)}</tbody>
              </table></div>
            )}
          </section>
          <section className="control-panel control-settings-panel">
            <div className="control-panel-heading"><div><p className="control-eyebrow">ESPACE PROPRIÉTAIRE / SÉCURITÉ</p><h3>Compte et mot de passe</h3></div></div>
            <div className="control-settings-account"><span>SESSION</span><strong>{user?.name}</strong><p>{user?.email}</p></div>
            <form id="control-password-form" className="control-form control-password-form" onSubmit={submitPassword}>
              <div className="control-form-grid">
                <ControlField label="Mot de passe actuel"><input name="current_password" type="password" autoComplete="current-password" required /></ControlField>
                <span />
                <ControlField label="Nouveau mot de passe" hint="12 caractères minimum."><input name="password" type="password" autoComplete="new-password" minLength={12} required /></ControlField>
                <ControlField label="Confirmer le mot de passe"><input name="password_confirmation" type="password" autoComplete="new-password" minLength={12} required /></ControlField>
              </div>
              {passwordError && <p className="control-inline-error" role="alert">{passwordError}</p>}
              {passwordMessage && <p className="control-success-message" role="status">{passwordMessage}</p>}
              <div className="control-form-actions"><button className="control-button" disabled={updatePassword.isPending}>{updatePassword.isPending ? 'Mise à jour…' : 'Changer le mot de passe'}</button></div>
            </form>
          </section>
        </>
      )}
      {editingZone && (
        <ControlModal title={editingZone.id ? 'Modifier la zone' : 'Nouvelle zone'} eyebrow="PARAMÈTRES / LIVRAISON" onClose={() => setEditingZone(null)}>
          <form className="control-form" onSubmit={submitZone}>
            <ControlField label="Nom de zone"><input name="name" required maxLength={120} defaultValue={editingZone.name} /></ControlField>
            <ControlField label="Ville"><input name="city" maxLength={120} defaultValue={editingZone.city ?? ''} /></ControlField>
            <ControlField label="Frais indicatifs (XOF)"><input name="fee_xof" type="number" min={0} max={10000000} required defaultValue={editingZone.fee_xof} /></ControlField>
            <ControlField label="Notes"><textarea name="notes" rows={2} maxLength={1000} defaultValue={editingZone.notes ?? ''} /></ControlField>
            <label className="control-checkbox"><input type="checkbox" name="is_active" defaultChecked={editingZone.is_active} /> Zone active</label>
            {zoneError && <p className="control-inline-error" role="alert">{zoneError}</p>}
            <div className="control-form-actions"><button type="button" className="control-button control-button-quiet" onClick={() => setEditingZone(null)}>Annuler</button><button className="control-button" disabled={saveZone.isPending}>{saveZone.isPending ? 'Enregistrement…' : 'Enregistrer'}</button></div>
          </form>
        </ControlModal>
      )}
    </div>
  )
}
