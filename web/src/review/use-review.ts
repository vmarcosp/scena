import { useCallback, useEffect, useEffectEvent, useState } from 'react'
import { isRecord, validTarget } from '../preview/preview-protocol'
import type { Target } from '../preview/preview-protocol'

export type Actor = { role: 'author' | 'agent' | 'reviewer', name?: string }
export const actorRoles: Record<Actor['role'], string> = { author: 'Author', agent: 'Agent', reviewer: 'Reviewer' }

export type Thread = {
  thread: string
  lifecycle: 'open' | 'resolved'
  body: string
  original_target: Target
  current_target: Target
  original_revision: string
  current_revision: string
  created_at: string
  updated_at: string
  replies: Reply[]
  actor?: Actor
  status_actor?: Actor
  status_version?: number
}
export type Reply = { id: string, body: string, created_at: string, actor?: Actor }

export type Snapshot = {
  review: string
  revision: string
  preview: string
  version: number
  source_status: 'available' | 'invalid' | 'unavailable'
  threads: Thread[]
}

function validActor(value: unknown): value is Actor | undefined {
  return value === undefined || (isRecord(value) &&
    (value.role === 'author' || value.role === 'agent' || value.role === 'reviewer') &&
    (value.name === undefined || typeof value.name === 'string'))
}

export function validReply(value: unknown): value is Reply {
  return isRecord(value) && typeof value.id === 'string' && typeof value.body === 'string' &&
    typeof value.created_at === 'string' && validActor(value.actor)
}

type SnapshotThread = Omit<Thread, 'replies'> & { replies?: Reply[] }

function validThread(value: unknown): value is SnapshotThread {
  return isRecord(value) && typeof value.thread === 'string' && typeof value.body === 'string' &&
    (value.lifecycle === 'open' || value.lifecycle === 'resolved') &&
    typeof value.original_revision === 'string' && typeof value.current_revision === 'string' &&
    typeof value.created_at === 'string' && typeof value.updated_at === 'string' &&
    (value.replies === undefined || (Array.isArray(value.replies) && value.replies.every(validReply))) &&
    validTarget(value.original_target) && validTarget(value.current_target) &&
    validActor(value.actor) && validActor(value.status_actor) &&
    (value.status_version === undefined || (Number.isSafeInteger(value.status_version) &&
      typeof value.status_version === 'number' && value.status_version >= 0))
}

function validSnapshot(value: unknown): value is Omit<Snapshot, 'threads'> & { threads: SnapshotThread[] } {
  return isRecord(value) && typeof value.review === 'string' && typeof value.revision === 'string' &&
    typeof value.preview === 'string' && value.preview.startsWith('/preview/') &&
    typeof value.version === 'number' && Number.isSafeInteger(value.version) &&
    (value.source_status === 'available' || value.source_status === 'invalid' || value.source_status === 'unavailable') &&
    Array.isArray(value.threads) && value.threads.every(validThread)
}

const api = '/api' + location.pathname
// The owner supplies a review-scoped capability in the launch URL fragment.
if (/^#[0-9a-f]{64}$/.test(location.hash)) {
  sessionStorage.setItem(api, location.hash.slice(1))
  history.replaceState(null, '', location.pathname)
}
const authority = sessionStorage.getItem(api)
export const canWrite = !!authority
export const readOnly = !canWrite && document.querySelector('meta[name="scena-access"]')?.getAttribute('content') === 'tailnet'

export function writeReview(path: string, payload?: object) {
  const headers = new Headers({ 'Content-Type': 'application/json' })
  if (authority) headers.set('Authorization', 'Bearer ' + authority)
  return fetch(api + path, {
    method: 'POST',
    signal: AbortSignal.timeout(5000),
    headers,
    body: JSON.stringify(payload ?? {}),
  })
}

export function useReview(onObserve: (data: unknown) => void) {
  const [review, setReview] = useState<Snapshot>()
  const [connection, setConnection] = useState('')
  const observe = useEffectEvent(onObserve)

  const refresh = useCallback(async () => {
    const response = await fetch(api, { signal: AbortSignal.timeout(5000) })
    if (!response.ok) throw Error()
    const next: unknown = await response.json()
    if (!validSnapshot(next)) throw Error()
    const snapshot: Snapshot = { ...next, threads: next.threads.map(thread => ({ ...thread, replies: thread.replies ?? [] })) }
    setReview(previous => previous && previous.version > snapshot.version ? previous : snapshot)
    setConnection('')
    return snapshot
  }, [])

  useEffect(() => {
    let stopped = false
    let retry: number | undefined
    let syncing = false
    let requested = false
    async function sync() {
      requested = true
      if (syncing) return
      syncing = true
      clearTimeout(retry)
      try {
        while (requested && !stopped) {
          requested = false
          await refresh()
        }
      } catch {
        if (!stopped) {
          setConnection('Review unavailable')
          retry = window.setTimeout(sync, 1000)
        }
      } finally {
        syncing = false
      }
    }
    const events = new EventSource(api + '/events')
    events.onopen = sync
    events.onmessage = sync
    events.addEventListener('observe', (event: MessageEvent<unknown>) => observe(event.data))
    events.onerror = () => setConnection('Reconnecting to review')
    sync()
    return () => {
      stopped = true
      clearTimeout(retry)
      events.close()
    }
  }, [refresh])

  function reportUnavailable() {
    setConnection('Review unavailable')
  }

  return { review, connection, refresh, reportUnavailable }
}
