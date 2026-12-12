import { Menu } from '@base-ui/react/menu'
import { useRef } from 'react'
import type { ReactNode, Ref, RefObject } from 'react'
import { targetStates } from '../preview/use-preview-bridge'
import type { TargetGeometry } from '../preview/preview-protocol'
import { menuItem, menuPopup } from '../review/review-toolbar'
import { guest } from '../review/guest-access'
import { actorRoles, readOnly } from '../review/use-review'
import type { Actor, Snapshot, Thread } from '../review/use-review'
import { buttonClass, Icon, IconButton, ReviewButton } from '../ui/review-controls'
import { CommentComposer, pickPrompt, targetName, threadTitle } from './comment-composer'
import type { Pick, useCommentComposer } from './comment-composer'
import { ReplyComposer } from './reply-composer'
import type { useReplyComposer } from './reply-composer'

export type NumberedThread = { thread: Thread, number: number }
export type Filter = Thread['lifecycle']
export type DrawerSize = 'medium' | 'expanded'

const drawerScroll = 'inbox-content min-h-[var(--inbox-content-min,0px)] flex-1 overflow-auto overscroll-x-contain ' +
  'overscroll-y-[var(--inbox-scroll-chain,contain)] px-[var(--drawer-gutter)] pt-2 pb-3 [scrollbar-width:thin] phone:pt-3'

type Pane =
  | {
      page: 'list', filter: Filter, query: string, threads: NumberedThread[], scrollRef: Ref<HTMLDivElement>,
      onFilter: (filter: Filter) => void, onQuery: (query: string) => void,
      onOpen: (thread: Thread, opener: HTMLButtonElement) => void,
    }
  | {
      page: 'conversation', thread: Thread, review: Snapshot, replies: ReturnType<typeof useReplyComposer>,
      pending: boolean, canReplace: boolean, manualReference: boolean,
      onCopy: (reference: string) => void, onReveal: () => void, onReplace: () => void, onLifecycle: () => void,
    }
  | { page: 'compose', composer: ReturnType<typeof useCommentComposer>, onPick: () => void }
  | {
      page: 'replace', thread: Thread, pick: Pick | null, pending: boolean, canPick: boolean, onPick: () => void,
      onConfirm: () => void,
    }

type ThreadPanelProps = {
  pane: Pane
  size: DrawerSize
  modal: boolean
  number?: number
  feedback: ReactNode
  drawerRef: RefObject<HTMLDialogElement | null>
  headingRef: Ref<HTMLHeadingElement>
  geometry: ReadonlyMap<string, TargetGeometry>
  canWrite: boolean
  onBack: () => void
  onClose: () => void
  onSize: (size: DrawerSize) => void
}

export function ThreadPanel({ pane, size, modal, number, feedback, drawerRef, headingRef, geometry, canWrite, onBack, onClose, onSize }: ThreadPanelProps) {
  const drag = useRef<{ id: number, y: number } | null>(null)
  const targetTitle = pane.page === 'list' ? 'Inbox' :
    pane.page === 'compose' ? 'Comment' : pane.page === 'replace' ? 'Replace attachment' :
    threadTitle(pane.thread.original_target, pane.thread.body)
  const titleLabel = pane.page === 'conversation' && number ? `Thread #${number}: ${targetTitle}` : undefined
  return <dialog ref={drawerRef} id="inbox-drawer" role={modal ? undefined : 'complementary'}
    aria-labelledby="inbox-title" data-review-occluder data-size={size} data-page={pane.page}
    onCancel={event => { event.preventDefault(); onClose() }}
    onClick={event => {
      if (modal && event.target === event.currentTarget && event.clientY < event.currentTarget.getBoundingClientRect().top) onClose()
    }}
    className="inbox-drawer pointer-events-auto flex min-h-0 flex-col rounded-surface border border-solid border-border bg-panel text-[.8125rem] leading-[1.42] [overflow-wrap:anywhere]">
    <div aria-hidden="true" className="hidden h-5 shrink-0 touch-none cursor-ns-resize place-items-center phone:grid"
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current = { id: event.pointerId, y: event.clientY }
      }}
      onPointerUp={event => {
        if (drag.current?.id !== event.pointerId) return
        const delta = event.clientY - drag.current.y
        drag.current = null
        if (Math.abs(delta) >= 28) onSize(delta < 0 ? 'expanded' : 'medium')
      }}
      onPointerCancel={() => { drag.current = null }}>
      <span className="h-1 w-[34px] rounded-control bg-border" />
    </div>
    <header className="flex min-h-[48px] shrink-0 items-center gap-1 ps-[var(--drawer-gutter)] pe-2 phone:border-0 phone:border-b phone:border-solid phone:border-border phone:gap-0 phone:ps-2 phone:pe-1">
      {pane.page !== 'list' && <IconButton icon="left"
        label={pane.page === 'replace' ? 'Back to conversation' : 'Back to inbox'}
        className="-ms-2 me-0.5" onClick={onBack} />}
      <h1 ref={headingRef} id="inbox-title" tabIndex={-1} title={targetTitle} aria-label={titleLabel}
        className={'inbox-heading m-0 min-w-0 flex-1 outline-none ' + (pane.page === 'conversation' ? 'truncate' : 'line-clamp-2')}>
        {targetTitle}
      </h1>
      {pane.page === 'conversation' && <>
        {!guest && !readOnly && <ResolveButton thread={pane.thread} pending={pane.pending} onClick={pane.onLifecycle} />}
        <ThreadActions {...pane} canWrite={canWrite} container={modal ? drawerRef : undefined} />
      </>}
      {modal && <IconButton icon={size === 'expanded' ? 'minimize' : 'maximize'}
        label={size === 'expanded' ? 'Show less of the inbox' : 'Expand inbox'}
        onClick={() => onSize(size === 'expanded' ? 'medium' : 'expanded')} />}
      <IconButton icon="close" label={pane.page === 'compose' ? 'Close comment draft' : 'Close inbox'} onClick={onClose} />
    </header>
    {feedback}
    {pane.page === 'list' && <InboxList {...pane} geometry={geometry} />}
    {pane.page === 'conversation' && <Conversation key={pane.thread.thread} {...pane} canWrite={canWrite}
      attachment={geometry.get(pane.thread.thread)} />}
    {pane.page === 'compose' && <CommentComposer composer={pane.composer} scrollClass={drawerScroll}
      onPick={pane.onPick} />}
    {pane.page === 'replace' && <ReplacementDraft {...pane} />}
  </dialog>
}

function InboxList({ filter, query, threads, scrollRef, onFilter, onQuery, onOpen, geometry }:
  Extract<Pane, { page: 'list' }> & { geometry: ReadonlyMap<string, TargetGeometry> }) {
  const search = query.trim().toLocaleLowerCase()
  const matches = threads.filter(({ thread }) => {
    if (thread.lifecycle !== filter) return false
    if (!search) return true
    return [targetName(thread.original_target), thread.original_target.quote, targetName(thread.current_target),
      thread.current_target.quote, thread.body, ...thread.replies.map(reply => reply.body)]
      .some(text => text.toLocaleLowerCase().includes(search))
  })
  const openCount = threads.filter(({ thread }) => thread.lifecycle === 'open').length
  return <div ref={scrollRef} className={drawerScroll}>
    <label className="relative mb-1.5 block">
      <span className="sr-only">Search threads</span>
      <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted"><Icon name="search" /></span>
      <input type="search" className="review-field min-h-11 w-full rounded-control py-1 pr-2 pl-9 text-sm phone:text-base touch:text-base"
        placeholder="Search threads…" autoComplete="off" value={query} onChange={event => onQuery(event.target.value)} />
    </label>
    <div role="group" aria-label="Thread status" className="mb-1 flex items-center gap-3 border-0 border-b border-solid border-border">
      <ReviewButton className="inbox-filter rounded-b-none px-1" aria-pressed={filter === 'open'} onClick={() => onFilter('open')}>
        Open <span className="ml-1 text-xs tabular-nums text-muted">{openCount}</span>
      </ReviewButton>
      <ReviewButton className="inbox-filter rounded-b-none px-1" aria-pressed={filter === 'resolved'} onClick={() => onFilter('resolved')}>
        Resolved <span className="ml-1 text-xs tabular-nums text-muted">{threads.length - openCount}</span>
      </ReviewButton>
    </div>
    {matches.length ? <ul className="m-0 list-none p-0">
      {matches.map(({ thread, number }) => {
        const attachment = geometry.get(thread.thread)
        return <li key={thread.thread} className="border-0 border-solid border-border [&+li]:border-t">
          <ReviewButton data-thread-row={thread.thread} onClick={event => onOpen(thread, event.currentTarget)}
            className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 px-1 py-3 text-left text-ink">
            <span aria-label={`Thread ${number}`}
              className="grid size-7 place-items-center rounded-full bg-avatar text-xs font-bold tabular-nums text-action">{number}</span>
            <span>
              <strong className="block text-[.9375rem] leading-[1.25] font-[650]">{threadTitle(thread.original_target, thread.body)}</strong>
              <span className="mt-0.5 line-clamp-2 text-xs leading-[1.35] text-muted">{thread.body}</span>
            </span>
            <span className="grid justify-items-end gap-1 text-right text-xs whitespace-nowrap text-muted">
              {attachment && !attachment.box && (attachment.status === 'removed' || attachment.status === 'ambiguous')
                ? targetStates[attachment.status] : <Icon name="right" />}
              {!!thread.replies.length && <span>{thread.replies.length} {thread.replies.length === 1 ? 'reply' : 'replies'}</span>}
            </span>
          </ReviewButton>
        </li>
      })}
    </ul> : <p className="my-2 text-muted">{search ? 'No matching conversations.' : `No ${filter} threads.`}</p>}
  </div>
}

function ResolveButton({ thread, pending, onClick }: { thread: Thread, pending: boolean, onClick: () => void }) {
  const resolved = thread.lifecycle === 'resolved'
  const label = resolved ? 'Reopen' : 'Resolve'
  return <ReviewButton aria-label={label} title={label} disabled={pending} onClick={onClick}
    className="inline-flex shrink-0 items-center justify-center px-2 text-[.875rem] font-semibold">
    <span className="hidden max-[360px]:inline-flex"><Icon name={resolved ? 'reopen' : 'check'} /></span>
    <span className="max-[360px]:sr-only">{label}</span>
  </ReviewButton>
}

function ThreadActions({ thread, review, canWrite, canReplace, container, onCopy, onReveal, onReplace }:
  Extract<Pane, { page: 'conversation' }> & { canWrite: boolean, container?: RefObject<HTMLDialogElement | null> }) {
  return <Menu.Root>
    <Menu.Trigger className={buttonClass + ' inline-flex items-center justify-center px-0'} aria-label="Thread actions">
      <Icon name="more" />
    </Menu.Trigger>
    <Menu.Portal container={container}>
      <Menu.Positioner side="bottom" sideOffset={3} align="end" className="z-20">
        <Menu.Popup className={menuPopup}>
          <Menu.Item className={menuItem} onClick={onReveal}>Show on artifact</Menu.Item>
          <Menu.Item className={menuItem} onClick={() => onCopy(review.review + '/' + thread.thread)}>Copy reference</Menu.Item>
          {!guest && canWrite &&
            <Menu.Item className={menuItem} disabled={!canReplace} onClick={onReplace}>Replace attachment</Menu.Item>
          }
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
}

function Conversation({ thread, review, replies, canWrite, attachment, manualReference, onReveal }:
  Extract<Pane, { page: 'conversation' }> & { canWrite: boolean, attachment?: TargetGeometry }) {
  const original = thread.original_target
  const current = thread.current_target
  const isQuote = 'kind' in current && current.kind === 'range'
  const currentText = current.quote || targetName(current)
  const originalText = original.quote || targetName(original)
  return <>
    <div className={drawerScroll}>
      <ReviewButton onClick={onReveal}
        className="review-attachment mt-1 mb-3 phone:mb-5 flex w-full items-start gap-2.5 px-3 py-2.5 text-left">
        <span className="mt-0.5 text-muted"><Icon name={isQuote ? 'quote' : 'file'} /></span>
        <span className="min-w-0">
          <span className="mb-0.5 block text-xs font-semibold text-muted">{isQuote ? 'Selected text' : 'Selected element'}</span>
          <span className="block text-[.875rem] text-ink">{currentText}</span>
        </span>
      </ReviewButton>
      {currentText !== originalText && <div className="mb-5 px-3 text-muted">
        <span className="mb-0.5 block text-xs font-semibold">Original attachment</span>
        <p className="m-0 text-[.875rem]">{originalText}</p>
      </div>}
      {attachment && !attachment.box && attachment.status !== 'attached' &&
        <p className="my-1 text-xs text-muted">{targetStates[attachment.status]}</p>}
      {thread.lifecycle === 'resolved' && <p className="my-1 text-xs text-muted">
        {thread.status_actor ? `Resolved by ${thread.status_actor.name || actorRoles[thread.status_actor.role]}` : 'Resolved'}
      </p>}
      {manualReference && <label className="mb-2 grid gap-1 text-xs">Thread reference
        <input className="review-field min-h-11 w-full rounded-control p-2 text-sm phone:text-base touch:text-base"
          readOnly value={review.review + '/' + thread.thread} onFocus={event => event.currentTarget.select()} />
      </label>}
      <article aria-label="Conversation" className="mt-0 mb-2 grid gap-3 phone:gap-5">
        <Message body={thread.body} date={thread.created_at} actor={thread.actor} />
        {thread.replies.map(reply => <Message key={reply.id} body={reply.body} date={reply.created_at} actor={reply.actor} reply />)}
      </article>
    </div>
    {canWrite && <ReplyComposer thread={thread.thread} composer={replies} />}
  </>
}

const displayDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

function Message({ body, date, actor, reply = false }: { body: string, date: string, actor?: Actor, reply?: boolean }) {
  const timestamp = new Date(date)
  const role = actor?.invite_id ? 'Guest' : actorRoles[actor?.role ?? 'reviewer']
  const name = actor?.name || role
  return <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2.5">
    <span aria-hidden="true" className={'grid size-[26px] place-items-center phone:size-8 rounded-full text-[.6875rem] font-bold text-action ' +
      (reply ? 'bg-avatar-alt' : 'bg-avatar')}>{name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join('').toLocaleUpperCase()}</span>
    <div>
      <header className="flex flex-wrap items-baseline justify-between gap-x-2 py-0.5">
        <div className="flex flex-wrap items-baseline gap-x-1.5">
          <strong className="text-[.875rem]">{name}</strong>
          {actor?.name && <span className="text-xs text-muted">{role}</span>}
        </div>
        {Number.isFinite(timestamp.valueOf()) && <time dateTime={date} className="text-xs whitespace-nowrap text-muted">
          {displayDate.format(timestamp)}
        </time>}
      </header>
      <p className="mt-0.5 mb-0 text-[.9375rem] leading-[1.44] whitespace-pre-wrap">{body}</p>
    </div>
  </div>
}

function ReplacementDraft({ thread, pick, pending, canPick, onPick, onConfirm }: Extract<Pane, { page: 'replace' }>) {
  return <>
    <div className={drawerScroll}>
      <blockquote className="m-0 whitespace-pre-wrap">{thread.body}</blockquote>
      <p className="my-2 rounded-control bg-field px-2.5 py-2 text-[.8rem]">
        {pick ? pick.target.quote || targetName(pick.target) : pickPrompt}
      </p>
      {pick?.target.incomplete && <p className="my-1 text-xs">Target evidence incomplete</p>}
      {pick?.target.truncated && <p className="my-1 text-xs">Target evidence truncated</p>}
    </div>
    <div className="flex shrink-0 flex-wrap justify-end gap-1 px-2.5 py-1.5">
      <ReviewButton disabled={!canPick} onClick={onPick}>{pick ? 'Pick another target' : 'Pick a target'}</ReviewButton>
      <ReviewButton primary disabled={!pick || pending} onClick={onConfirm}>Confirm replacement</ReviewButton>
    </div>
  </>
}
