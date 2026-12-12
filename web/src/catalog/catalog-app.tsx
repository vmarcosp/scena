import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import type { HostedAccount } from '../access/hosted-app'
import { isRecord } from '../preview/preview-protocol'
import { ReviewButton } from '../ui/review-controls'
import { BrandBar } from '../ui/review-theme'

type ReviewSummary = {
  review: string
  title: string
  revision: string
  version: number
  open_threads: number
  total_threads: number
  created_at: string
  updated_at: string
}

function formatTime(iso: string) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function validReviewSummary(value: unknown): value is ReviewSummary {
  return isRecord(value) && typeof value.review === 'string' && typeof value.title === 'string' &&
    typeof value.revision === 'string' && typeof value.version === 'number' &&
    typeof value.open_threads === 'number' && typeof value.total_threads === 'number' &&
    typeof value.updated_at === 'string'
}

export function CatalogApp({ account }: { account?: HostedAccount }) {
  const [reviews, setReviews] = useState<ReviewSummary[]>()
  const [error, setError] = useState('')
  const [publishing, setPublishing] = useState(false)
  const authenticated = !!account
  const sessionEnded = useEffectEvent(() => account?.onSessionEnded())
  const fileInput = useRef<HTMLInputElement>(null)

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/reviews', { signal: AbortSignal.timeout(5000) })
      if (authenticated && response.status === 401) {
        setReviews(undefined)
        sessionEnded()
        return
      }
      if (!response.ok) throw Error(`HTTP ${response.status}`)
      const data: unknown = await response.json()
      if (!Array.isArray(data) || !data.every(validReviewSummary)) throw Error('Failed to load reviews')
      setReviews(data)
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reviews')
    }
  }, [authenticated])

  useEffect(() => {
    void load()
    if (!authenticated) return
    const reload = () => { if (document.visibilityState === 'visible') void load() }
    const timer = window.setInterval(reload, 5000)
    document.addEventListener('visibilitychange', reload)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', reload)
    }
  }, [authenticated, load])

  async function handleFile(file: File | undefined) {
    if (!file) return
    setPublishing(true)
    setError('')
    try {
      const html = await file.text()
      const title = file.name.replace(/\.html?$/i, '').trim() || undefined
      const response = await fetch('/api/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ html, title }),
      })
      if (!response.ok) {
        const message = await response.text()
        throw Error(message || `Publish failed (${response.status})`)
      }
      const created = await response.json() as { review_id: string }
      location.href = `/reviews/${created.review_id}`
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish HTML')
    } finally {
      setPublishing(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const origin = location.origin

  return (
    <div className="h-dvh overflow-y-auto bg-frame text-ink">
      <BrandBar compact={authenticated}>
        {account && <div className="flex min-w-0 items-center gap-3">
          <span className="truncate text-sm text-muted">{account.session.user.name || account.session.user.email}</span>
          <ReviewButton className="shrink-0 text-sm" onClick={account.onSignOut}>Sign out</ReviewButton>
        </div>}
      </BrandBar>
      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-solid border-border pb-5">
          <div>
            <h1 className="review-heading m-0 text-ink">Reviews</h1>
            <p className="mt-1 mb-0 text-sm text-muted">
              {authenticated ? null : 'Hosted artifact reviews on private network'}
              {reviews ? `${authenticated ? '' : ' · '}${reviews.length} ${reviews.length === 1 ? 'review' : 'reviews'}` : ''}
            </p>
          </div>
          {!account && <div className="flex items-center gap-2">
            <input
              ref={fileInput}
              type="file"
              accept=".html,.htm,text/html"
              className="hidden"
              onChange={e => void handleFile(e.target.files?.[0])}
            />
            <ReviewButton type="button" primary disabled={publishing} onClick={() => fileInput.current?.click()}
              className="px-4 text-sm">
              {publishing ? 'Publishing…' : 'Publish HTML'}
            </ReviewButton>
          </div>}
        </header>

        {account?.signOutError && <p role="alert" className="text-sm text-accent">Could not sign out. Try again.</p>}
        {error && (
          <div role="alert" className="rounded-surface border border-solid border-border bg-panel px-4 py-3 text-sm text-accent">
            {error}
          </div>
        )}

        {!reviews && !error && (
          <div className="rounded-surface border border-solid border-border bg-panel px-4 py-8 text-center text-sm text-muted">
            Loading reviews…
          </div>
        )}

        {reviews && reviews.length === 0 && (
          <div className="rounded-surface border border-solid border-border bg-panel p-6">
            <h2 className="review-heading m-0 text-ink">{authenticated ? 'No reviews available' : 'No artifacts published yet'}</h2>
            {authenticated ? <p className="mt-2 mb-0 text-sm text-muted">Open a review link to request access.</p> : <>
            <p className="mt-2 mb-4 text-sm text-muted">
              Upload a standalone HTML file with the button above, or publish from your workspace CLI:
            </p>
            <pre className="m-0 overflow-x-auto rounded-control border border-solid border-border bg-field p-3 text-xs text-ink">
              {`scena publish ./artifact.html --remote ${origin}`}
            </pre>
            </>}
          </div>
        )}

        {reviews && reviews.length > 0 && (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {reviews.map(item => (
              <li
                key={item.review}
                className="flex flex-wrap items-center justify-between gap-4 rounded-surface border border-solid border-border bg-panel p-4"
              >
                <div className="min-w-0 flex-1">
                  <a
                    href={`/reviews/${item.review}`}
                    className="block truncate text-base font-medium text-ink no-underline hover:underline"
                  >
                    {item.title}
                  </a>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted tabular-nums">
                    <span>v{item.version}</span>
                    <span>
                      {item.open_threads} open / {item.total_threads} {item.total_threads === 1 ? 'thread' : 'threads'}
                    </span>
                    <span title={item.revision}>rev {item.revision.slice(0, 8)}</span>
                    <span title={item.review}>id {item.review.slice(0, 8)}</span>
                    {item.updated_at && <span>{formatTime(item.updated_at)}</span>}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <a
                    href={`/reviews/${item.review}`}
                    className="inline-flex min-h-11 items-center rounded-control border border-solid border-border bg-field px-3 text-xs font-medium text-ink no-underline hover:bg-active"
                  >
                    Open
                  </a>
                  <a
                    href={`/api/reviews/${item.review}/export`}
                    className="inline-flex min-h-11 items-center rounded-control border border-solid border-border bg-field px-3 text-xs font-medium text-ink no-underline hover:bg-active"
                  >
                    Download
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  )
}
