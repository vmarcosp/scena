import { isRecord, validTarget } from '../preview/preview-protocol'
import type { Actor, Snapshot, Thread } from '../review/use-review'

export const reviewPath = '/reviews/release-readiness'
const previewUrl = '/preview/release-readiness?reload=prototype'
export const artifactTitle = 'Release readiness'
export const isAccessDemo = location.pathname === reviewPath || location.pathname === '/'
export const people = {
  owner: { name: 'Marcos Pereira', email: 'marcos@example.com', initials: 'MP' },
  requester: { name: 'Ana Ribeiro', email: 'ana@example.com', initials: 'AR' },
  viewer: { name: 'Bruno Costa', email: 'bruno@example.com', initials: 'BC' },
  editor: { name: 'Helena Martins', email: 'helena@example.com', initials: 'HM' },
  guest: { name: 'Diego Santos', email: 'diego@example.com', initials: 'DS' },
  sofia: { name: 'Sofia Almeida', email: 'sofia@example.com', initials: 'SA' },
  joao: { name: 'João Nunes', email: 'joao@example.com', initials: 'JN' },
  marina: { name: 'Marina Lopes', email: 'marina@example.com', initials: 'ML' },
} as const
export type PersonId = keyof typeof people
export type Role = 'viewer' | 'commenter' | 'editor'
export const roleLabels: Record<Role, string> = {
  viewer: 'Viewer',
  commenter: 'Commenter',
  editor: 'Editor',
}
type Request = { note: string, status: 'pending' | 'declined' }
export type AccessState = {
  grants: Partial<Record<PersonId, Role>>,
  requests: Partial<Record<PersonId, Request>>,
  revoked: PersonId[],
}

const accessKey = 'scena/prototype/release-access/v1'
const threadKey = 'scena/prototype/release-threads/v1'
const personKey = 'scena/prototype/release-account/v1'
const revision = '8afd257c0e65a416'
const knownPeople = Object.keys(people) as PersonId[]

function read<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback }
  catch { return fallback }
}

function save<T>(key: string, data: T) {
  localStorage.setItem(key, JSON.stringify(data))
  window.dispatchEvent(new Event(key))
}

function subscribe(key: string, listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) listener()
  }
  window.addEventListener('storage', onStorage)
  window.addEventListener(key, listener)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(key, listener)
  }
}

export function activeAccount() {
  const id = sessionStorage.getItem(personKey)
  return knownPeople.find(person => person === id) ?? null
}

export function signIn(person: PersonId | null) {
  if (person) sessionStorage.setItem(personKey, person)
  else sessionStorage.removeItem(personKey)
}

export function readAccess() {
  return read<AccessState>(accessKey, {
    grants: { viewer: 'viewer', editor: 'editor' }, requests: {}, revoked: [],
  })
}

export function subscribeAccess(listener: () => void) {
  return subscribe(accessKey, listener)
}

export function requestAccess(person: PersonId, note: string) {
  const state = readAccess()
  if (person === 'owner' || state.grants[person] || state.requests[person]) return
  state.requests[person] = { note: note.trim().slice(0, 500), status: 'pending' }
  save(accessKey, state)
}

export function grantAccess(people: readonly PersonId[], role: Role, { newOnly = false } = {}) {
  if (activeAccount() !== 'owner') return 0
  const state = readAccess()
  const recipients = people.filter(person => person !== 'owner' && (!newOnly || !state.grants[person]))
  if (!recipients.length) return 0
  for (const person of recipients) {
    state.grants[person] = role
    delete state.requests[person]
  }
  state.revoked = state.revoked.filter(person => !recipients.includes(person))
  save(accessKey, state)
  return recipients.length
}

export function declineRequest(person: PersonId) {
  const state = readAccess()
  const request = state.requests[person]
  if (activeAccount() !== 'owner' || request?.status !== 'pending') return
  state.requests[person] = { ...request, status: 'declined' }
  save(accessKey, state)
}

export function revokeAccess(person: PersonId) {
  const state = readAccess()
  if (activeAccount() !== 'owner' || person === 'owner' || !state.grants[person]) return
  delete state.grants[person]
  state.revoked = [...state.revoked, person]
  save(accessKey, state)
}

type ThreadState = { version: number, threads: Thread[] }
const originalTarget = { anchor: 'rollback-check', label: 'Rollback gate', quote: '', truncated: false, before: '', after: '' }
const initialThreads: ThreadState = {
  version: 1,
  threads: [{
    thread: 'release-rollback-gate',
    lifecycle: 'open',
    body: 'Can we confirm who makes the rollback call if error rates rise?',
    original_target: originalTarget,
    current_target: originalTarget,
    original_revision: revision,
    current_revision: revision,
    created_at: '2026-12-10T14:20:00Z',
    updated_at: '2026-12-10T14:20:00Z',
    replies: [],
    actor: { role: 'reviewer', name: people.editor.name },
  }],
}

export function subscribeReview(listener: () => void) {
  return subscribe(threadKey, listener)
}

export function readReview(): Snapshot | undefined {
  const person = activeAccount()
  if (!person || (person !== 'owner' && !readAccess().grants[person])) return
  return {
    ...read(threadKey, initialThreads),
    review: 'release-readiness',
    revision,
    preview: previewUrl,
    source_status: 'available',
  }
}

export async function changeReview(path: string, payload: unknown) {
  const person = activeAccount()
  if (!person || !isRecord(payload)) return new Response(null, { status: 400 })
  const role = readAccess().grants[person]
  const canEdit = person === 'owner' || role === 'editor'
  if (!canEdit && role !== 'commenter') return new Response(null, { status: 403 })

  const current = read<ThreadState>(threadKey, initialThreads)
  const time = new Date().toISOString()
  const actor: Actor = { role: person === 'owner' ? 'author' : 'reviewer', name: people[person].name }

  function commit(threads: Thread[], receipt: object) {
    save(threadKey, { version: current.version + 1, threads })
    return Response.json(receipt)
  }

  if (path === '/threads') {
    const { attempt, body, target } = payload
    if (payload.revision !== revision) return new Response(null, { status: 409 })
    if (typeof attempt !== 'string' || typeof body !== 'string' || !body.trim() || !validTarget(target)) {
      return new Response(null, { status: 400 })
    }
    if (current.threads.some(thread => thread.thread === attempt)) return Response.json({ thread: attempt })
    return commit([...current.threads, {
      thread: attempt, lifecycle: 'open', body,
      original_target: target, current_target: target,
      original_revision: revision, current_revision: revision,
      created_at: time, updated_at: time, actor, replies: [],
    }], { thread: attempt })
  }

  const [, encodedThread, action] = /^\/threads\/([^/]+)\/([^/]+)$/.exec(path) ?? []
  const thread = current.threads.find(thread => encodedThread && thread.thread === decodeURIComponent(encodedThread))
  if (!thread) return new Response(null, { status: 404 })
  const update = (next: Thread, result: object) => commit(
    current.threads.map(item => item.thread === thread.thread ? next : item), result,
  )

  if (action === 'replies') {
    const { attempt, body } = payload
    if (typeof attempt !== 'string' || typeof body !== 'string' || !body.trim()) {
      return new Response(null, { status: 400 })
    }
    const existing = thread.replies.find(reply => reply.id === attempt)
    if (existing) return Response.json(existing)
    const reply = { id: attempt, body, actor, created_at: time }
    return update({ ...thread, updated_at: time, replies: [...thread.replies, reply] }, reply)
  }
  if (!canEdit) return new Response(null, { status: 403 })

  if (action === 'attach') {
    if (payload.revision !== revision) return new Response(null, { status: 409 })
    if (!validTarget(payload.target)) return new Response(null, { status: 400 })
    return update({ ...thread, current_target: payload.target, current_revision: revision, updated_at: time }, {})
  }

  if (action === 'resolve' || action === 'reopen') {
    if (payload.if_status_version !== undefined && payload.if_status_version !== thread.status_version) {
      return new Response(null, { status: 409 })
    }
    const lifecycle = action === 'resolve' ? 'resolved' : 'open'
    const status_version = (thread.status_version ?? 0) + 1
    return update({ ...thread, lifecycle, status_version, status_actor: actor, updated_at: time }, {
      lifecycle, status_version, updated_at: time, changed: thread.lifecycle !== lifecycle,
    })
  }

  return new Response(null, { status: 404 })
}
