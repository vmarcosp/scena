import { useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArtifactPreview } from '../preview/artifact-preview'
import type { PreviewSpace } from '../preview/artifact-preview'
import { usePreviewBridge } from '../preview/use-preview-bridge'
import { isRecord } from '../preview/preview-protocol'
import type { Target } from '../preview/preview-protocol'
import { pickPrompt, useCommentComposer } from '../threads/comment-composer'
import type { Pick } from '../threads/comment-composer'
import { useReplyComposer } from '../threads/reply-composer'
import { ThreadPanel } from '../threads/thread-panel'
import type { DrawerSize, Filter } from '../threads/thread-panel'
import { Icon, ReviewButton } from '../ui/review-controls'
import { BrandBar } from '../ui/review-theme'
import { ReviewToolbar, statusText } from './review-toolbar'
import { DisplayNameDialog, useReviewIdentity } from './review-identity'
import { canWrite, readOnly, useReview, writeReview } from './use-review'
import { guest, GuestGate, useGuestPreview } from './guest-access'
import type { Thread } from './use-review'

type View = { page: 'closed' | 'list' | 'compose' } |
  { page: 'conversation' | 'reveal' | 'replace' | 'pick-replacement', thread: string }
type Undo = { thread: string, previous: Filter, current: Filter, version: number }
const emptySpace: PreviewSpace = { width: 0, height: 0, covers: [] }
const phoneLayout = '(max-width: 850px), (pointer: coarse) and (max-height: 500px)'

export function ReviewApp() {
  const { review, connection, refresh, reportUnavailable, access, unlocked } = useReview(data => preview.observe(data, review))
  const identity = useReviewIdentity()
  const [view, setView] = useState<View>({ page: 'closed' })
  const [expanded, setExpanded] = useState(false)
  const [phone, setPhone] = useState(() => window.matchMedia(phoneLayout).matches)
  const [size, setSize] = useState<DrawerSize>('medium')
  const [filter, setFilter] = useState<Filter>('open')
  const [query, setQuery] = useState('')
  const [pick, setPick] = useState<Pick | null>(null)
  const [replacement, setReplacement] = useState<Pick | null>(null)
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState('')
  const [manualReference, setManualReference] = useState('')
  const [undo, setUndo] = useState<Undo>()
  const [space, setSpace] = useState<PreviewSpace>(emptySpace)
  const mutation = useRef(false)
  const shell = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const previewRegion = useRef<HTMLDivElement>(null)
  const drawerElement = useRef<HTMLDialogElement>(null)
  const focusComment = useRef(false)
  const inspectButton = useRef<HTMLButtonElement>(null)
  const browseButton = useRef<HTMLButtonElement>(null)
  const nameOpener = useRef<HTMLButtonElement | null>(null)
  const expandButton = useRef<HTMLButtonElement>(null)
  const threadsButton = useRef<HTMLButtonElement>(null)
  const optionsButton = useRef<HTMLButtonElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const returnButton = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const listScroll = useRef(0)
  const opener = useRef<HTMLButtonElement | null>(null)
  const focusRow = useRef('')
  const priorView = useRef(view)
  const revision = review?.revision
  const selected = 'thread' in view ? view.thread : undefined
  const thread = review?.threads.find(thread => thread.thread === selected)
  const activeAttachment = !phone && view.page === 'conversation' ? view.thread : undefined
  const numbered = useMemo(() => review?.threads.map((thread, index) => ({ thread, number: index + 1 })) ?? [],
    [review?.threads])
  const geometryTargets = useMemo(() => numbered
    .filter(({ thread }) => thread.lifecycle === 'open' || thread.thread === selected)
    .map(({ thread }) => ({ thread: thread.thread, target: thread.current_target,
      sameRevision: thread.current_revision === revision,
      outline: thread.thread === activeAttachment && 'kind' in thread.current_target &&
        thread.current_target.kind === 'range' })), [numbered, selected, revision, activeAttachment])
  const validPick = pick?.revision === revision ? pick : null
  const validReplacement = replacement?.revision === revision ? replacement : null
  const composer = useCommentComposer({
    name: identity.name,
    pick: validPick,
    clearPick: () => setPick(null),
    onPosted: sentToAgent => {
      setNotice(sentToAgent ? 'Comment posted and queued for an agent.' : 'Comment posted.')
      if (priorView.current.page !== 'compose') return
      opener.current = null
      setSize('medium')
      setExpanded(false)
      setView({ page: 'closed' })
    },
    refresh, reportUnavailable,
  })
  const replies = useReplyComposer(refresh, reportUnavailable, identity.name)
  const preview = usePreviewBridge(revision, geometryTargets, {
    onReset: () => { setPick(null); setReplacement(null) },
    onBrowse: finishInspect,
    onPick: openComment,
    onObservation: ({ request, revision, status }) => {
      if (!guest && canWrite) void writeReview('/observations/' + request, { revision, status }).catch(() => {})
    },
  })
  const previewSrc = useGuestPreview(preview.closed ? undefined : review?.preview, preview.generation)
  const ready = !preview.closed && preview.phase.state === 'ready'
  const drawer = view.page === 'list' || view.page === 'compose' ||
    !!thread && (view.page === 'conversation' || view.page === 'replace')
  const inspecting = preview.mode !== 'browse'
  const showIdentity = !guest && !readOnly && !!review && identity.editing && view.page === 'closed' && !inspecting
  const canPick = canWrite && ready && !pending && !composer.pending && !composer.attempt
  const draftAvailable = !!(composer.body || composer.attempt || composer.sendToAgent || validPick)
  const undoThread = review?.threads.find(thread => thread.thread === undo?.thread)
  const canUndo = undo && undoThread?.lifecycle === undo.current && undoThread.status_version === undo.version
  const controlsOpen = !phone || expanded
  const threadsOpen = drawer && (phone || view.page !== 'compose')
  const status = statusText(preview, connection, review?.source_status)

  useLayoutEffect(() => {
    const media = window.matchMedia(phoneLayout)
    const update = () => setPhone(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  useLayoutEffect(() => {
    const panel = drawerElement.current
    if (!panel) return
    const active = document.activeElement
    const retainedFocus = active instanceof HTMLElement && panel.contains(active) ? active : null
    if (phone !== panel.matches(':modal')) {
      if (panel.open) panel.close()
      if (phone) panel.showModal()
    }
    if (!phone) panel.open = true
    ;(retainedFocus ?? heading.current)?.focus({ preventScroll: true })
  }, [drawer, phone])

  useLayoutEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    function fitViewport() {
      if (!shell.current || !viewport) return
      // Safari can pan and resize the visual viewport for its keyboard.
      // Keep pinch zoom under browser control.
      const keyboard = viewport.scale === 1 && viewport.height < window.innerHeight - 40
      shell.current.dataset.keyboard = String(keyboard)
      if (keyboard) {
        shell.current.style.setProperty('--shell-height', viewport.height + 'px')
        shell.current.style.setProperty('--shell-offset', viewport.offsetTop + 'px')
      } else {
        shell.current.style.removeProperty('--shell-height')
        shell.current.style.removeProperty('--shell-offset')
      }
    }
    fitViewport()
    viewport.addEventListener('resize', fitViewport)
    viewport.addEventListener('scroll', fitViewport)
    window.addEventListener('resize', fitViewport)
    return () => {
      viewport.removeEventListener('resize', fitViewport)
      viewport.removeEventListener('scroll', fitViewport)
      window.removeEventListener('resize', fitViewport)
    }
  }, [])

  useLayoutEffect(() => {
    const surface = previewRegion.current
    if (!surface || !stage.current) return
    const occluders = Array.from(stage.current.querySelectorAll('[data-review-occluder]'))
    const measure = () => {
      const { left, top, width, height } = surface.getBoundingClientRect()
      const covers = occluders.map(element => element.getBoundingClientRect())
        .filter(box => box.width > 0 && box.height > 0)
        .map(({ x, y, width, height }): PreviewSpace['covers'][number] => [x - left, y - top, width, height])
      const next = { width, height, covers }
      setSpace(previous => JSON.stringify(previous) === JSON.stringify(next) ? previous : next)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(surface)
    for (const element of occluders) observer.observe(element)
    return () => observer.disconnect()
  }, [drawer, phone, expanded, size, view.page, inspecting, draftAvailable, notice, canUndo, preview.attachment, status, showIdentity])

  useLayoutEffect(() => {
    const previous = priorView.current
    priorView.current = view
    if (previous === view) return
    if (drawerElement.current) drawerElement.current.scrollTop = 0
    if (view.page === 'list') {
      if (list.current) list.current.scrollTop = listScroll.current
      const row = Array.from(list.current?.querySelectorAll<HTMLButtonElement>('button[data-thread-row]') ?? [])
        .find(button => button.dataset.threadRow === focusRow.current)
      focusRow.current = ''
      ;(row ?? heading.current)?.focus({ preventScroll: true })
    } else if (view.page === 'reveal' || view.page === 'pick-replacement') {
      returnButton.current?.focus({ preventScroll: true })
    } else if (drawer) {
      const field = !phone && view.page === 'compose' && focusComment.current
        ? drawerElement.current?.querySelector<HTMLTextAreaElement>('textarea') : null
      ;(field ?? heading.current)?.focus({ preventScroll: true })
      focusComment.current = false
    } else if (view.page === 'closed') {
      if (inspecting) return
      if (opener.current?.isConnected && opener.current.offsetWidth && !opener.current.disabled) {
        opener.current.focus({ preventScroll: true })
      } else focusToolbar('thread' in previous || previous.page === 'list')
      opener.current = null
    }
  }, [view, drawer])

  const target = thread?.current_target
  const revealTarget = useEffectEvent(() => {
    if (view.page !== 'reveal' || !target) return
    const canvas = previewRegion.current?.getBoundingClientRect()
    if (!canvas || !stage.current) return
    const chrome = Array.from(stage.current.querySelectorAll('[data-reveal-boundary]'), element => element.getBoundingClientRect())
    const chromeTop = Math.min(canvas.bottom, ...chrome.filter(rect =>
      rect.right > canvas.left && rect.left < canvas.right && rect.bottom > canvas.top).map(rect => rect.top))
    preview.reveal(target, Math.max(1, chromeTop - canvas.top - 6), thread?.current_revision === revision)
  })
  useLayoutEffect(() => {
    if (ready) revealTarget()
  }, [view, target && JSON.stringify(target), thread?.current_revision, revision, preview.sessionId, ready])

  function focusToolbar(preferThreads: boolean) {
    const control = phone && !expanded ? expandButton.current :
      preferThreads || phone ? threadsButton.current : browseButton.current
    control?.focus({ preventScroll: true })
  }

  function rememberList() {
    if (view.page === 'list' && list.current) listScroll.current = list.current.scrollTop
  }

  function openThread(thread: Thread, button: HTMLButtonElement) {
    rememberList()
    if (view.page === 'closed' || view.page === 'reveal') opener.current = button
    preview.changeMode('browse', false)
    setExpanded(true)
    setView({ page: 'conversation', thread: thread.thread })
    setNotice('')
    setManualReference('')
  }

  function openList() {
    if (!drawer && view.page === 'closed') opener.current = threadsButton.current
    if (view.page === 'reveal' || view.page === 'conversation') focusRow.current = view.thread
    preview.changeMode('browse', false)
    setExpanded(true)
    setView({ page: 'list' })
    setNotice('')
  }

  function closeDrawer() {
    rememberList()
    preview.changeMode('browse', false)
    setView({ page: 'closed' })
  }

  function finishInspect() {
    if (view.page === 'pick-replacement') setView({ page: 'replace', thread: view.thread })
    else inspectButton.current?.focus({ preventScroll: true })
  }

  function startInspect() {
    if (!canPick) return
    rememberList()
    opener.current = inspectButton.current
    setNotice('')
    if (view.page !== 'closed') setView({ page: 'closed' })
    preview.changeMode('element')
  }

  function toggleInspect() {
    if (inspecting) {
      preview.changeMode('browse', false)
      finishInspect()
    } else startInspect()
  }

  function openComment(target: Target | null) {
    if (!canPick || !target || !revision) return
    if (view.page === 'pick-replacement') {
      setReplacement({ target, revision })
      setView({ page: 'replace', thread: view.thread })
    } else {
      setPick({ target, revision })
      composer.resetTarget()
      opener.current = inspectButton.current
      focusComment.current = true
      setView({ page: 'compose' })
    }
    preview.changeMode('browse', false)
  }

  function startReplacement(thread: Thread) {
    if (!canPick) return
    setReplacement(null)
    setNotice('')
    setView({ page: 'pick-replacement', thread: thread.thread })
    preview.changeMode('element')
  }

  async function confirmAttachment(thread: Thread) {
    if (!validReplacement || mutation.current || !ready) return
    mutation.current = true
    setPending(true)
    try {
      const response = await writeReview('/threads/' + encodeURIComponent(thread.thread) + '/attach', validReplacement)
      if (response.status === 409) {
        setReplacement(null)
        setNotice(pickPrompt)
      } else if (response.ok) {
        setReplacement(null)
        setNotice('Replacement saved.')
        setView(previous => previous.page === 'replace' && previous.thread === thread.thread
          ? { page: 'conversation', thread: thread.thread } : previous)
      } else throw Error()
      await refresh().catch(reportUnavailable)
    } catch {
      setNotice('Could not confirm replacement.')
    } finally {
      mutation.current = false
      setPending(false)
    }
  }

  async function lifecycle(thread: Thread, action: Filter, undoVersion?: number) {
    if (mutation.current) return
    mutation.current = true
    setPending(true)
    try {
      const response = await writeReview('/threads/' + encodeURIComponent(thread.thread) +
        (action === 'resolved' ? '/resolve' : '/reopen'), { name: identity.name, if_status_version: undoVersion })
      if (response.status === 409 && undoVersion !== undefined) {
        setUndo(undefined)
        setNotice('Thread status changed.')
        await refresh().catch(reportUnavailable)
        return
      }
      if (!response.ok) throw Error()
      const receipt: unknown = await response.json()
      if (!isRecord(receipt) || receipt.lifecycle !== action || typeof receipt.updated_at !== 'string') throw Error()
      setUndo(undoVersion === undefined && receipt.changed === true &&
        typeof receipt.status_version === 'number' && Number.isSafeInteger(receipt.status_version)
        ? { thread: thread.thread, previous: thread.lifecycle, current: action, version: receipt.status_version }
        : undefined)
      setNotice(action === 'resolved' ? 'Thread resolved.' : 'Thread reopened.')
      await refresh().catch(reportUnavailable)
    } catch {
      setNotice('Could not update the thread.')
    } finally {
      mutation.current = false
      setPending(false)
    }
  }

  function copyReference(reference: string) {
    void (async () => {
      try {
        await navigator.clipboard.writeText(reference)
        setNotice('Reference copied.')
      } catch {
        if (selected) setManualReference(selected)
        setNotice('Select the thread reference to copy it.')
      }
    })()
  }

  function goBack() {
    if (view.page === 'replace' && thread) {
      setReplacement(null)
      setNotice('')
      setView({ page: 'conversation', thread: thread.thread })
    } else openList()
  }

  const pane = view.page === 'list' ? {
    page: 'list' as const, filter, query, threads: numbered, scrollRef: list,
    onFilter: (next: Filter) => {
      if (next === filter) return
      setFilter(next)
      if (list.current) list.current.scrollTop = listScroll.current = 0
    },
    onQuery: (next: string) => {
      setQuery(next)
      if (list.current) list.current.scrollTop = listScroll.current = 0
    },
    onOpen: openThread,
  } : view.page === 'compose' ? {
    page: 'compose' as const, composer, onPick: startInspect,
  } : view.page === 'replace' && thread ? {
    page: 'replace' as const, thread, pick: validReplacement, pending, canPick,
    onPick: () => startReplacement(thread), onConfirm: () => void confirmAttachment(thread),
  } : view.page === 'conversation' && review && thread ? {
    page: 'conversation' as const, thread, review, replies, pending, canReplace: canPick,
    manualReference: manualReference === thread.thread, onCopy: copyReference,
    onReveal: () => {
      preview.changeMode('browse', false)
      setView({ page: 'reveal', thread: thread.thread })
    },
    onReplace: () => startReplacement(thread),
    onLifecycle: () => void lifecycle(thread, thread.lifecycle === 'open' ? 'resolved' : 'open'),
  } : null

  function onEscape(event: React.KeyboardEvent) {
    if (event.key !== 'Escape' || event.defaultPrevented || showIdentity) return
    if (inspecting) {
      event.preventDefault()
      preview.changeMode('browse', false)
      finishInspect()
    } else if (drawer || view.page === 'reveal') {
      event.preventDefault()
      closeDrawer()
    } else if (phone && expanded) {
      setExpanded(false)
      expandButton.current?.focus({ preventScroll: true })
    }
  }

  const feedback = (notice || canUndo) && <div data-review-occluder={!phone || !drawer || undefined}
    className={'review-feedback flex max-w-full items-center gap-1 border border-solid border-border bg-panel px-2.5 text-[.8125rem] ' +
      (phone && drawer ? 'shrink-0 border-x-0 border-t-0' :
        'absolute top-2 left-1/2 z-[6] w-max max-w-[calc(100%-16px)] -translate-x-1/2 rounded-surface shadow-lift')}>
    <span role="status" className="py-2">{notice || (undo?.current === 'resolved' ? 'Thread resolved.' : 'Thread reopened.')}</span>
    {canUndo && <ReviewButton disabled={pending} onClick={() => void lifecycle(undoThread, undo.previous, undo.version)}>Undo</ReviewButton>}
  </div>

  if (guest && access) return <GuestGate access={access} onUnlock={unlocked} />

  return <main ref={shell} className="review-shell" onKeyDown={onEscape}>
    {phone && <BrandBar />}
    <div ref={stage} className="review-stage relative isolate min-h-0 flex-1">
      <section aria-label="Artifact canvas"
        className="review-canvas flex min-h-0 min-w-0 flex-col overflow-hidden bg-field">
        {phone && <header className="flex min-h-[42px] shrink-0 items-center gap-2.5 border-0 border-b border-solid border-border px-3">
          <Icon name="file" />
          <span className="review-canvas-heading">Artifact preview</span>
          <span role="status" className={status === 'Ready' ? 'sr-only' :
            'ml-auto min-w-0 max-w-[65%] py-1.5 text-right text-xs text-muted [overflow-wrap:anywhere]'}>{status}</span>
          {status === 'Ready' && revision &&
            <span className="ml-auto whitespace-nowrap text-xs text-muted tabular-nums" title={revision}>Revision {revision.slice(0, 8)}</span>}
        </header>}
        <div ref={previewRegion} className="relative min-h-0 flex-1">
          <ArtifactPreview src={previewSrc} bridge={preview} threads={numbered} activeThread={selected}
            attachmentOutline={preview.attachmentOutline}
            space={space} showPins={!inspecting && view.page !== 'compose' && view.page !== 'replace'}
            selectionAction={canPick && inspecting && preview.selection ? {
              kind: view.page === 'pick-replacement' ? 'replacement' : 'comment', activate: () => openComment(preview.selection),
            } : undefined}
            onOpenThread={openThread} onPinLost={() => focusToolbar(true)} />
        </div>
      </section>
      {!phone && <div role="status" data-review-occluder={status !== 'Ready' || undefined}
        className={status === 'Ready' ? 'sr-only' :
          'absolute top-2 right-3 z-[4] max-w-[calc(100%-24px)] rounded-surface border border-solid border-border bg-panel px-3 py-2 text-xs text-muted shadow-lift [overflow-wrap:anywhere]'}>{status}</div>}
      <DisplayNameDialog open={showIdentity} name={identity.name} container={shell}
        finalFocus={() => {
          const control = nameOpener.current ?? (!phone ? browseButton.current : expanded ? optionsButton.current : expandButton.current)
          nameOpener.current = null
          return control
        }}
        onSave={identity.save} onClose={() => identity.setEditing(false)} />
      {(view.page === 'reveal' || view.page === 'pick-replacement') && <div
        data-review-occluder data-reveal-boundary
        className="absolute right-[max(22px,env(safe-area-inset-right))] bottom-[max(84px,calc(64px+env(safe-area-inset-bottom)))] z-[4] flex max-w-[calc(100%-24px)] flex-wrap items-center gap-1 rounded-surface border border-solid border-border bg-panel px-1 text-[.8125rem] shadow-lift phone:right-3 phone:bottom-16">
        {view.page === 'reveal' && preview.attachment && <span role="status" className="px-1.5 text-muted">{preview.attachment}</span>}
        <ReviewButton ref={returnButton} onClick={() => {
          if (view.page === 'reveal' || view.page === 'pick-replacement') {
            preview.changeMode('browse', false)
            setView({ page: 'conversation', thread: view.thread })
          }
        }}>{view.page === 'reveal' ? 'Back to thread' : 'Cancel replacement'}</ReviewButton>
      </div>}
      {(!phone || !drawer) && feedback}
      <div className="review-dock" data-expanded={controlsOpen}>
        <ReviewToolbar bridge={preview} phone={phone} expanded={controlsOpen} revision={revision}
          browseButton={browseButton} inspectButton={inspectButton} expandButton={expandButton}
          threadsButton={threadsButton} optionsButton={optionsButton} drawer={threadsOpen}
          browsing={!inspecting && (view.page === 'closed' || view.page === 'reveal')}
          composing={!phone && view.page === 'compose'}
          openCount={numbered.filter(({ thread }) => thread.lifecycle === 'open').length}
          canWrite={canWrite} canPick={canPick} hasDraft={canWrite && draftAvailable && view.page !== 'compose'}
          onExpand={() => {
            identity.setEditing(false)
            if (expanded) {
              if (drawer || inspecting || view.page === 'reveal') closeDrawer()
              opener.current = null
              expandButton.current?.focus({ preventScroll: true })
            }
            setExpanded(!expanded)
          }}
          onBrowse={() => {
            if (view.page === 'pick-replacement') {
              preview.changeMode('browse', false)
              finishInspect()
            } else if (drawer || inspecting || view.page === 'reveal') {
              opener.current = browseButton.current
              closeDrawer()
            }
          }}
          onThreads={() => { if (threadsOpen) closeDrawer(); else openList() }}
          onIdentity={() => {
            nameOpener.current = optionsButton.current
            if (view.page !== 'closed' || inspecting) closeDrawer()
            identity.setEditing(true)
          }}
          onInspect={toggleInspect}
          onText={() => preview.changeMode(preview.mode === 'text' ? 'element' : 'text')}
          onResume={() => {
            rememberList()
            preview.changeMode('browse', false)
            setView({ page: 'compose' })
          }} />
      </div>
      {pane && <ThreadPanel pane={pane} size={size} modal={phone}
        number={numbered.find(({ thread }) => thread.thread === selected)?.number}
        feedback={phone && feedback} drawerRef={drawerElement} headingRef={heading} geometry={preview.geometry}
        canWrite={canWrite} onBack={goBack} onClose={closeDrawer} onSize={setSize} />}
    </div>
  </main>
}
