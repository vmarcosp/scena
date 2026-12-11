import { useEffect, useState } from 'react'
import { isRecord } from '../preview/preview-protocol'
import { ReviewButton } from '../ui/review-controls'
import { BrandBar } from '../ui/review-theme'

const credential = /^[0-9a-f]{32}\.[0-9a-f]{64}$/
const api = '/api' + location.pathname
const inviteKey = api + '/invite'
const sessionKey = api + '/session'

export const guest = document.querySelector('meta[name="scena-access"]')?.getAttribute('content') === 'guest'

function readInvite() {
  const token = location.hash.slice('#invite='.length)
  return location.hash.startsWith('#invite=') && credential.test(token) ? token : null
}

if (guest) {
  const token = readInvite()
  if (token) {
    if (token !== sessionStorage.getItem(inviteKey)) sessionStorage.removeItem(sessionKey)
    sessionStorage.setItem(inviteKey, token)
  }
  if (location.hash) history.replaceState(null, '', location.pathname)
  window.addEventListener('hashchange', () => {
    if (readInvite()) location.reload()
  })
}

export function guestCredentials() {
  return guest ? sessionStorage.getItem(sessionKey) ?? sessionStorage.getItem(inviteKey) : null
}

export function guestHeaders(value = guestCredentials()) {
  return value ? { Authorization: 'Invite ' + value } : undefined
}

export function discardGuestSession() {
  if (!sessionStorage.getItem(sessionKey)) return false
  sessionStorage.removeItem(sessionKey)
  return true
}

export async function unlockGuest(pin: string) {
  const response = await fetch(api + '/unlock', {
    method: 'POST',
    headers: { ...guestHeaders(sessionStorage.getItem(inviteKey)), 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin }),
    signal: AbortSignal.timeout(8000),
  })
  if (response.status === 429) return 'Wait a moment before trying again.'
  if (response.status === 401) return 'PIN incorrect or invite unavailable.'
  if (!response.ok) return 'Could not unlock this review.'
  const input: unknown = await response.json()
  if (!isRecord(input) || typeof input.session !== 'string' || !credential.test(input.session)) {
    return 'Could not unlock this review.'
  }
  sessionStorage.setItem(sessionKey, input.session)
}

export function GuestGate({ access, onUnlock }: { access: 'pin' | 'denied', onUnlock: () => void }) {
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return <div className="flex h-dvh flex-col overflow-auto bg-frame">
    <BrandBar />
    <main className="grid flex-1 place-items-center p-4">
      <section className="grid w-full max-w-sm gap-3 rounded-surface border border-solid border-border bg-panel p-6">
        <h1 className="review-heading m-0">{access === 'pin' ? 'Unlock review' : 'Invite unavailable'}</h1>
        {access === 'pin' ? <form className="grid gap-3" onSubmit={async event => {
          event.preventDefault()
          if (busy) return
          setBusy(true)
          setError('')
          try {
            const message = await unlockGuest(pin)
            if (message) setError(message)
            else onUnlock()
          } catch {
            setError('Could not unlock this review.')
          } finally {
            setBusy(false)
          }
        }}>
          <label className="grid gap-1 text-sm">
            <span>Six-digit PIN</span>
            <input type="text" inputMode="numeric" autoComplete="off" maxLength={6}
              className="review-field min-h-11 w-full rounded-control px-2 text-base"
              value={pin} onChange={event => setPin(event.target.value.replace(/[^0-9]/g, ''))} />
          </label>
          {error && <p role="status" className="m-0 text-sm">{error}</p>}
          <ReviewButton primary type="submit" disabled={busy || pin.length !== 6}>Unlock</ReviewButton>
        </form> : <p className="m-0 text-sm text-muted">Ask the review owner for an active invite link.</p>}
      </section>
    </main>
  </div>
}

export function useGuestPreview(path: string | undefined, generation: string) {
  const [ticket, setTicket] = useState<{ generation: string, path: string, url: string }>()
  useEffect(() => {
    if (!guest || !path) return
    const controller = new AbortController()
    const previewPath = path
    void (async () => {
      try {
        const response = await fetch(api + '/tickets', {
          method: 'POST', headers: guestHeaders(),
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]),
        })
        if (!response.ok) return
        const data: unknown = await response.json()
        if (!controller.signal.aborted && isRecord(data) && typeof data.preview === 'string' &&
            data.preview.startsWith(previewPath + '?ticket=') &&
            /^[0-9a-f]{64}$/.test(data.preview.slice(previewPath.length + 8))) {
          setTicket({ generation, path: previewPath, url: data.preview })
        }
      } catch {
        // The preview bridge reports timeouts and offers a fresh load.
      }
    })()
    return () => controller.abort()
  }, [path, generation])
  if (!guest) return path
  return ticket && ticket.generation === generation && ticket.path === path ? ticket.url : undefined
}
