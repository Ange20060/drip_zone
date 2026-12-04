import { useEffect, useState } from 'react'

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export function InstallAppButton() {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  const [showInstructions, setShowInstructions] = useState(false)
  const [installed, setInstalled] = useState(() => window.matchMedia('(display-mode: standalone)').matches)

  useEffect(() => {
    const handleInstallPrompt = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as InstallPromptEvent)
      setShowInstructions(false)
    }
    const handleInstalled = () => {
      setInstalled(true)
      setInstallPrompt(null)
      setShowInstructions(false)
    }

    window.addEventListener('beforeinstallprompt', handleInstallPrompt)
    window.addEventListener('appinstalled', handleInstalled)

    return () => {
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt)
      window.removeEventListener('appinstalled', handleInstalled)
    }
  }, [])

  async function install() {
    if (!installPrompt) {
      setShowInstructions((current) => !current)
      return
    }

    await installPrompt.prompt()
    const choice = await installPrompt.userChoice
    setInstallPrompt(null)
    if (choice.outcome === 'accepted') setInstalled(true)
  }

  return (
    <li>
      <button
        className="footer-install-button"
        type="button"
        onClick={install}
        disabled={installed}
        aria-expanded={showInstructions}
        aria-controls="install-app-help"
      >
        {installed ? 'Application installée' : 'Installer / ajouter l’application'}
      </button>
      {showInstructions && !installed && (
        <div className="footer-install-help" id="install-app-help" role="status">
          <p>iPhone ou iPad : dans Safari, ouvre Partager puis « Sur l’écran d’accueil ».</p>
          <p>Android : dans le menu du navigateur, choisis « Installer l’application » ou « Ajouter à l’écran d’accueil ».</p>
        </div>
      )}
    </li>
  )
}
