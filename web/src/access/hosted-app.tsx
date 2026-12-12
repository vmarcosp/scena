import { ArrowRight, Clock3, LockKeyhole, ShieldX } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { CatalogApp } from '../catalog/catalog-app'
import { ReviewApp } from '../review/review-app'
import { buttonClass, ReviewButton } from '../ui/review-controls'
import { BrandBar } from '../ui/review-theme'
import { Person } from './access-person'
import { HostedError, loadSession, loginUrl, redeemInvite, requestStatus, sendRequest, signOut } from './hosted-api'
import type { Provider, RequestStatus, Session } from './hosted-api'

function AccessCard({ title, icon = 'lock', children }: {
  title: string, icon?: 'lock' | 'wait' | 'denied', children?: ReactNode,
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const Symbol = icon === 'wait' ? Clock3 : icon === 'denied' ? ShieldX : LockKeyhole
  useLayoutEffect(() => {
    document.title = 'Scena'
    heading.current?.focus({ preventScroll: true })
  }, [title])
  return <div className="access-front">
    <BrandBar compact />
    <main className="access-stage">
      <section className="access-card" aria-labelledby="access-heading">
        <div className="access-symbol" aria-hidden="true"><Symbol /></div>
        <h1 className="access-title" id="access-heading" ref={heading} tabIndex={-1}>{title}</h1>
        {children}
      </section>
    </main>
  </div>
}

function SignIn({ providers, review }: { providers: Provider[], review: boolean }) {
  return <AccessCard title="Sign in to Scena">
    <p className="access-description">{review ? 'Sign in to open this private review.' : 'Sign in to open your reviews.'}</p>
    {providers.map(provider => <a key={provider.id} href={loginUrl(provider)}
      className={buttonClass + ' review-button-primary font-[650] access-primary access-provider'}>
      Continue with {provider.label} <ArrowRight aria-hidden="true" size={17} strokeWidth={1.55} />
    </a>)}
    {!providers.length && <p className="access-description">Ask your Scena administrator to configure sign-in.</p>}
  </AccessCard>
}

export function HostedApp({ review }: { review: boolean }) {
  const [identity, setIdentity] = useState<Awaited<ReturnType<typeof loadSession>>>()
  const [loadError, setLoadError] = useState(false)
  const [signOutError, setSignOutError] = useState(false)
  const signOutInProgress = useRef(false)

  const reloadSession = useCallback(async (signal?: AbortSignal) => {
    try {
      const fresh = await loadSession(signal)
      if (signal?.aborted) return
      setIdentity(fresh)
      setLoadError(false)
    } catch {
      if (!signal?.aborted) setLoadError(true)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void reloadSession(controller.signal)
    return () => controller.abort()
  }, [reloadSession])

  function sessionEnded() {
    setIdentity(previous => previous && { ...previous, session: null })
    void reloadSession()
  }

  async function logout() {
    if (!identity?.session || signOutInProgress.current) return
    signOutInProgress.current = true
    setSignOutError(false)
    try {
      await signOut(identity.session)
      setIdentity({ providers: identity.providers, session: null })
    } catch (error) {
      if (error instanceof HostedError && error.status === 401) sessionEnded()
      else setSignOutError(true)
    } finally {
      signOutInProgress.current = false
    }
  }

  if (loadError) return <AccessCard title="Sign-in unavailable" icon="denied">
    <p className="access-description">Scena could not check your session.</p>
    <ReviewButton primary className="access-primary" onClick={() => void reloadSession()}>Try again</ReviewButton>
  </AccessCard>
  if (!identity) return <AccessCard title="Checking sign-in" icon="wait" />
  if (!identity.session) return <SignIn providers={identity.providers} review={review} />

  const { session } = identity
  const account = {
    session, onSignOut: () => void logout(), signOutError,
    onSessionEnded: sessionEnded,
  }
  if (!review) return <CatalogApp key={session.user.id} account={account} />
  return <HostedReview key={session.user.id} account={account} />
}

export type HostedAccount = {
  session: Session
  onSignOut: () => void
  onSessionEnded: () => void
  signOutError: boolean
}

function HostedReview({ account }: { account: HostedAccount }) {
  const [invite, setInvite] = useState(() => new URLSearchParams(location.search).get('invite'))
  const [inviteStatus, setInviteStatus] = useState<'working' | 'pending' | 'unavailable'>(
    invite ? 'working' : 'unavailable',
  )
  const { session, onSessionEnded } = account
  const expire = useRef(onSessionEnded)
  useLayoutEffect(() => { expire.current = onSessionEnded }, [onSessionEnded])
  useEffect(() => {
    if (!invite) return
    const controller = new AbortController()
    void (async () => {
      try {
        const status = await redeemInvite(session, invite, controller.signal)
        if (controller.signal.aborted) return
        const url = new URL(location.href)
        url.searchParams.delete('invite')
        history.replaceState(null, '', url)
        setInviteStatus(status === 'pending' ? 'pending' : 'unavailable')
        setInvite(null)
      } catch (error) {
        if (controller.signal.aborted) return
        if (error instanceof HostedError && error.status === 401) {
          expire.current()
          return
        }
        setInviteStatus('unavailable')
      }
    })()
    return () => controller.abort()
  }, [invite, session])

  if (invite && inviteStatus === 'working') return <AccessCard title="Checking invitation" icon="wait" />
  return <ReviewApp account={account} renderStatus={(props) =>
    <ReviewAccess {...props} account={account}
      invitePending={inviteStatus === 'pending'} inviteUnavailable={Boolean(invite)} />} />
}

export type ReviewAccessProps = {
  denied: boolean
  revoked: boolean
  unavailable: boolean
  onRetry: () => Promise<unknown>
}

function ReviewAccess({ denied, revoked, unavailable, onRetry, account, invitePending, inviteUnavailable }:
  ReviewAccessProps & { account: HostedAccount, invitePending: boolean, inviteUnavailable: boolean }) {
  const [status, setStatus] = useState<RequestStatus>(invitePending ? 'pending' : 'none')
  const [asking, setAsking] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const retry = useRef(onRetry)
  const expire = useRef(account.onSessionEnded)
  useLayoutEffect(() => {
    retry.current = onRetry
    expire.current = account.onSessionEnded
  }, [onRetry, account.onSessionEnded])

  useEffect(() => {
    if (!denied) return
    const controller = new AbortController()
    let timer: number | undefined
    async function check() {
      let delay = 1800
      try {
        const next = await requestStatus(controller.signal)
        if (controller.signal.aborted) return
        setStatus(next)
        if (next === 'approved') await retry.current()
      } catch (error) {
        if (controller.signal.aborted) return
        if (error instanceof HostedError && error.status === 401) {
          expire.current()
          return
        }
        delay = 4500
      }
      if (!controller.signal.aborted) timer = window.setTimeout(check, delay)
    }
    void check()
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [denied])

  if (!denied) return unavailable ? <AccessCard title="Review unavailable" icon="denied">
    <p className="access-description">Scena could not open this review.</p>
    <ReviewButton primary className="access-primary" onClick={() => void onRetry().catch(() => {})}>Try again</ReviewButton>
  </AccessCard> : <AccessCard title="Opening review" icon="wait" />

  const removed = status === 'revoked' || revoked
  const pending = status === 'pending'
  const declined = status === 'declined'
  const requesting = asking && !pending && !declined
  const title = requesting ? 'Request access' : pending ? 'Request sent' : declined ? 'Request declined' :
    removed ? 'Access removed' : 'You need access'

  async function submit() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const status = await sendRequest(account.session, message.trim())
      setStatus(status)
      if (status === 'approved') await onRetry()
      setAsking(false)
      setMessage('')
    } catch (error) {
      if (error instanceof HostedError && error.status === 401) account.onSessionEnded()
      else setError('Could not send your request. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return <AccessCard title={title} icon={requesting ? 'lock' : pending ? 'wait' : 'denied'}>
    {requesting ? <>
      <p className="access-description">The review owner will see your name, email, and message.</p>
      <form className="access-request" onSubmit={event => { event.preventDefault(); void submit() }}>
        <label htmlFor="request-note">Message <span>(optional)</span></label>
        <textarea id="request-note" className="review-field" rows={3} value={message} maxLength={500}
          onChange={event => setMessage(event.target.value)} placeholder="I’d like to review the next release." />
        {error && <p role="alert" className="access-description">{error}</p>}
        <div className="access-actions">
          <ReviewButton disabled={busy} onClick={() => { setAsking(false); setError('') }}>Cancel</ReviewButton>
          <ReviewButton disabled={busy} primary type="submit">{busy ? 'Sending…' : 'Send request'}</ReviewButton>
        </div>
      </form>
    </> : <>
      <p className="access-description">{declined ? 'The review owner declined this request.' :
        pending ? 'The review owner can approve your request. Open this same link to check your access.' :
          removed ? 'The review owner removed your access. You can send a new request.' :
            inviteUnavailable ? 'This invitation is unavailable. You can ask the review owner for access.' :
              'Only people approved by the review owner can open this link.'}</p>
      <div className="access-current"><span>{pending ? 'Requested by' : 'Signed in as'}</span>
        <Person person={account.session.user} /></div>
      {!pending && !declined && <ReviewButton primary className="access-primary" onClick={() => setAsking(true)}>
        Request access
      </ReviewButton>}
      <ReviewButton className="access-alternate" onClick={account.onSignOut}>Sign out</ReviewButton>
      {account.signOutError && <p role="alert" className="access-description">Could not sign out. Try again.</p>}
    </>}
  </AccessCard>
}
