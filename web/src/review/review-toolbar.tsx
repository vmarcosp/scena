import { Menu } from '@base-ui/react/menu'
import type { RefObject } from 'react'
import type { PreviewBridge } from '../preview/use-preview-bridge'
import { buttonClass, Icon, IconButton } from '../ui/review-controls'
import { guest } from './guest-access'
import { hosted, readOnly } from './use-review'
import type { Snapshot } from './use-review'

export const menuPopup = 'review-menu grid min-w-[154px] max-w-[min(19rem,calc(100vw-16px))] rounded-surface border border-solid ' +
  'border-border bg-panel p-1 text-[.8125rem] text-ink shadow-lift [overflow-wrap:anywhere]'
export const menuItem = 'review-menu-item flex min-h-11 cursor-pointer items-center rounded-control px-2.5 ' +
  'data-disabled:cursor-not-allowed data-disabled:text-muted'

type ReviewToolbarProps = {
  bridge: Pick<PreviewBridge, 'mode' | 'modePending' | 'closed' | 'phase' | 'reload' | 'close'>
  expanded: boolean
  inspectButton: RefObject<HTMLButtonElement | null>
  expandButton: RefObject<HTMLButtonElement | null>
  threadsButton: RefObject<HTMLButtonElement | null>
  optionsButton: RefObject<HTMLButtonElement | null>
  drawer: boolean
  openCount: number
  canWrite: boolean
  canPick: boolean
  hasDraft: boolean
  onExpand: () => void
  onThreads: () => void
  onIdentity: () => void
  onInspect: () => void
  onText: () => void
  onResume: () => void
}

export function statusText(bridge: Pick<PreviewBridge, 'closed' | 'phase'>, connection: string,
                           sourceStatus: Snapshot['source_status'] | undefined) {
  if (connection) return connection
  if (sourceStatus === 'invalid') return 'Invalid source'
  if (sourceStatus === 'unavailable') return 'Source unavailable'
  if (bridge.closed) return 'Preview closed'
  switch (bridge.phase.state) {
    case 'loading': return 'Loading preview'
    case 'ready': return 'Ready'
    case 'timeout': return 'Preview did not respond'
    case 'blocked': return 'Blocked resource: ' + bridge.phase.resource
  }
}

export function ReviewToolbar({ bridge, expanded, inspectButton, expandButton, threadsButton, optionsButton, drawer,
                                openCount, canWrite, canPick, hasDraft, onExpand, onThreads, onIdentity, onInspect,
                                onText, onResume }: ReviewToolbarProps) {
  const inspecting = bridge.mode !== 'browse'
  const collapseLabel = expanded ? 'Collapse review controls' : 'Expand review controls'
  return <footer aria-label="Review controls" data-review-occluder data-reveal-boundary
    className="review-toolbar pointer-events-auto flex shrink-0 items-center text-[.875rem]">
    <div className="review-toolbar-tools" inert={!expanded}>
      <div className="flex min-w-0 items-center gap-0.5 whitespace-nowrap [&>*]:max-w-none [&>*]:shrink-0">
        <IconButton ref={inspectButton} icon="comment" label="Comment" tooltip="Comment" aria-pressed={inspecting}
          aria-busy={bridge.modePending} disabled={!canPick && !inspecting} className="min-[360px]:px-2" onClick={onInspect}>
          <span className="hidden min-[360px]:inline">Comment</span>
        </IconButton>
        {inspecting && <IconButton icon="text" label="Pick text" tooltip="Pick text"
          className="hidden touch:inline-flex" aria-busy={bridge.modePending}
          aria-pressed={bridge.mode === 'text'} onClick={onText} />}
        <IconButton ref={threadsButton} icon="threads" label={`Threads, ${openCount} open`} tooltip="Threads"
          aria-controls={drawer ? 'inbox-drawer' : undefined} aria-expanded={drawer} onClick={onThreads}
          className="px-2 tabular-nums"><span className="hidden min-[360px]:inline">Threads</span><span className="text-xs text-muted">{openCount}</span></IconButton>
        {hasDraft && <IconButton icon="text" label="Resume comment" tooltip="Resume comment" onClick={onResume} />}
        <Menu.Root>
          <Menu.Trigger ref={optionsButton} className={buttonClass + ' mr-0.5 inline-flex items-center justify-center px-0'}
            aria-label="Preview options" data-tip="Preview options">
            <Icon name="more" />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner side="top" align="end" sideOffset={6} className="z-20">
              <Menu.Popup className={menuPopup}>
                {!canWrite && <div className="px-2.5 py-1 text-xs text-muted">{readOnly ? 'Read-only access' : 'Reviewer access'}</div>}
                {!guest && !readOnly && <Menu.Item className={menuItem} onClick={onIdentity}>Display name</Menu.Item>}
                {hosted && <Menu.Item className={menuItem} onClick={() => { location.href = '/' }}>All reviews</Menu.Item>}
                {hosted && <Menu.Item className={menuItem} onClick={() => { location.href = '/api' + location.pathname + '/export' }}>Download HTML</Menu.Item>}
                <Menu.Item className={menuItem} onClick={bridge.reload}>
                  {bridge.closed ? 'Open preview' : 'Reload preview'}
                </Menu.Item>
                {!bridge.closed && <Menu.Item className={menuItem} onClick={bridge.close}>
                  Close preview
                </Menu.Item>}
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>
    </div>
    <IconButton ref={expandButton} icon={expanded ? 'down' : 'up'} label={collapseLabel} tooltip={collapseLabel}
      onClick={onExpand} aria-expanded={expanded} className={expanded ? 'review-toolbar-toggle' :
        'w-12 items-end border-0 pb-0 enabled:hover:bg-transparent [&>svg]:h-[21px] [&>svg]:w-11 [&>svg]:rounded-t-control ' +
        '[&>svg]:border [&>svg]:border-solid [&>svg]:border-border [&>svg]:bg-panel [&>svg]:px-3 ' +
        'hover:[&>svg]:bg-active motion-safe:[&>svg]:transition-colors'} />
  </footer>
}
