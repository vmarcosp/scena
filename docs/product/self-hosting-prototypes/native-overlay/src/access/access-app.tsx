import { ArrowRight, Clock3, LockKeyhole, ShieldX } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { ReviewApp } from '../review/review-app'
import { ReviewButton } from '../ui/review-controls'
import { BrandBar } from '../ui/review-theme'
import { Person } from './access-person'
import {
  activeAccount, artifactTitle, people, readAccess, requestAccess, reviewPath, signIn, subscribeAccess,
} from './demo-state'
import type { PersonId } from './demo-state'

function initialAccount() {
  const url = new URL(location.href)
  const account = url.searchParams.get('as')
  const knownAccount = (Object.keys(people) as PersonId[]).find(person => person === account)
  if (knownAccount || account === 'signed-out') signIn(knownAccount ?? null)
  if (url.pathname === '/' || url.searchParams.has('as')) {
    url.pathname = reviewPath
    url.searchParams.delete('as')
    history.replaceState(null, '', url)
  }
  return activeAccount()
}

export function AccessApp() {
  const [account, setAccount] = useState(initialAccount)
  const [access, setAccess] = useState(readAccess)
  const [asking, setAsking] = useState(false)
  const [note, setNote] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const role = account === 'owner' ? 'owner' : account ? access.grants[account] : undefined
  const request = account ? access.requests[account] : undefined
  const removed = account ? access.revoked.includes(account) : false

  useLayoutEffect(() => subscribeAccess(() => setAccess(readAccess())), [])
  const view = role ? 'review' : !account ? 'login' : request?.status ?? (asking ? 'request' : 'denied')

  useLayoutEffect(() => {
    document.title = view === 'review' ? artifactTitle + ' · Scena' : 'Scena'
    heading.current?.focus()
  }, [view])

  function setSession(person: PersonId | null) {
    signIn(person)
    setAccount(person)
    setAsking(false)
    setNote('')
  }

  if (view === 'review' && account && role) {
    return <ReviewApp key={account + role} account={{
      id: account, role, access, onSignOut: () => setSession(null),
    }} />
  }

  const isDenied = view === 'denied' || view === 'declined'
  const title = {
    login: 'Sign in to Scena',
    denied: removed ? 'Access removed' : 'You need access',
    request: 'Request access',
    pending: 'Request sent',
    declined: 'Request declined',
  }[view === 'review' ? 'login' : view]
  const symbol = view === 'pending' ? <Clock3 /> : isDenied ? <ShieldX /> : <LockKeyhole />

  return <div className="access-front">
    <BrandBar compact />
    <main className="access-stage">
      <section className="access-card" aria-labelledby="access-heading">
        <div className="access-symbol" aria-hidden="true">{symbol}</div>
        <h1 className="access-title" id="access-heading" ref={heading} tabIndex={-1}>{title}</h1>
        {view === 'login' && <>
          <p className="access-description">Sign in to open this private review.</p>
          <ReviewButton primary className="access-primary" onClick={() => setSession('requester')}>
            Continue with Google <ArrowRight aria-hidden="true" size={17} strokeWidth={1.55} />
          </ReviewButton>
        </>}
        {account && isDenied && <>
          <p className="access-description">{view === 'declined'
            ? 'The review owner declined this request.'
            : removed ? 'The review owner removed your access. You can send a new request.'
              : 'Only people approved by the review owner can open this link.'}</p>
          <div className="access-current"><span>Signed in as</span><Person person={account} /></div>
          {view === 'denied' && <ReviewButton primary className="access-primary" onClick={() => setAsking(true)}>
            Request access
          </ReviewButton>}
          <ReviewButton className="access-alternate" onClick={() => setSession(null)}>Sign out</ReviewButton>
        </>}
        {account && view === 'request' && <>
          <p className="access-description">The review owner will see your name, email, and message.</p>
          <form className="access-request" onSubmit={event => {
            event.preventDefault()
            requestAccess(account, note)
            setAsking(false)
            setNote('')
          }}>
            <label htmlFor="request-note">Message <span>(optional)</span></label>
            <textarea id="request-note" className="review-field" rows={3} value={note} maxLength={500}
              onChange={event => setNote(event.target.value)} placeholder="I’d like to review the next release." />
            <div className="access-actions">
              <ReviewButton onClick={() => setAsking(false)}>Cancel</ReviewButton>
              <ReviewButton primary type="submit">Send request</ReviewButton>
            </div>
          </form>
        </>}
        {account && view === 'pending' && <>
          <p className="access-description">The review owner can approve your request. Open this same link to check your access.</p>
          <div className="access-current"><span>Requested by</span><Person person={account} /></div>
          <ReviewButton className="access-alternate" onClick={() => setSession(null)}>Sign out</ReviewButton>
        </>}
      </section>
    </main>
  </div>
}
