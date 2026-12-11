import { useCallback, useEffect, useRef, useState } from 'react'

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

export function CatalogApp() {
  const [reviews, setReviews] = useState<ReviewSummary[]>()
  const [error, setError] = useState('')
  const [publishing, setPublishing] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/reviews', { signal: AbortSignal.timeout(5000) })
      if (!response.ok) throw Error(`HTTP ${response.status}`)
      const data = await response.json() as ReviewSummary[]
      setReviews(data)
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reviews')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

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
      <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-8 sm:px-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-solid border-border pb-5">
          <div>
            <h1 className="m-0 text-xl font-semibold tracking-tight text-ink">Scena</h1>
            <p className="mt-1 mb-0 text-sm text-muted">
              Hosted artifact reviews on private network
              {reviews ? ` · ${reviews.length} ${reviews.length === 1 ? 'review' : 'reviews'}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={fileInput}
              type="file"
              accept=".html,.htm,text/html"
              className="hidden"
              onChange={e => void handleFile(e.target.files?.[0])}
            />
            <button
              type="button"
              disabled={publishing}
              onClick={() => fileInput.current?.click()}
              className="inline-flex h-9 cursor-pointer items-center rounded-control border border-solid border-transparent bg-action px-3.5 text-sm font-medium text-on-action disabled:cursor-not-allowed disabled:opacity-60"
            >
              {publishing ? 'Publishing…' : 'Publish HTML'}
            </button>
          </div>
        </header>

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
            <h2 className="m-0 text-base font-medium text-ink">No artifacts published yet</h2>
            <p className="mt-2 mb-4 text-sm text-muted">
              Upload a standalone HTML file with the button above, or publish from your workspace CLI:
            </p>
            <pre className="m-0 overflow-x-auto rounded-control border border-solid border-border bg-field p-3 text-xs text-ink">
              {`scena publish ./artifact.html --remote ${origin}`}
            </pre>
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
                    className="inline-flex h-8 items-center rounded-control border border-solid border-border bg-field px-3 text-xs font-medium text-ink no-underline hover:bg-active"
                  >
                    Open
                  </a>
                  <a
                    href={`/api/reviews/${item.review}/export`}
                    className="inline-flex h-8 items-center rounded-control border border-solid border-border bg-field px-3 text-xs font-medium text-ink no-underline hover:bg-active"
                  >
                    Download
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
