import { useEffect } from 'react'

export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · DRIP ZONE` : 'DRIP ZONE'
  }, [title])
}
