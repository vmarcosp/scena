import { Check, ChevronDown, Link2, LockKeyhole, Search, UserRoundPlus } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { IconButton, PanelFilters, ReviewButton } from '../ui/review-controls'
import { Person } from './access-person'
import { artifactTitle, declineRequest, grantAccess, people, revokeAccess, roleLabels, reviewPath } from './demo-state'
import type { AccessState, PersonId, Role } from './demo-state'

export type ReviewAccount = {
  id: PersonId,
  role: Role | 'owner',
  access: AccessState,
  onSignOut: () => void,
}

type Props = { access: AccessState, phone: boolean, onClose: () => void }

const roleDescriptions: Record<Role, string> = {
  viewer: 'Open the review and read its threads.',
  commenter: 'View the review, add comments, and reply.',
  editor: 'Comment and manage threads. Can publish new revisions.',
}
const personIds = Object.keys(people) as PersonId[]
const roles = Object.keys(roleLabels) as Role[]
const searchKey = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export function pendingRequests(access: AccessState) {
  return personIds.filter(person => access.requests[person]?.status === 'pending')
}

function RoleSelect({ id, label, role, onRole, short = false }:
  { id?: string, label: string, role: Role, onRole: (role: Role) => void, short?: boolean }) {
  return <span className={'access-role-control' + (short ? ' access-role-control-compact' : '')}>
    <select id={id} aria-label={label} className="review-field" value={role}
      onChange={event => {
        const next = roles.find(value => value === event.target.value)
        if (next) onRole(next)
      }}>
      {roles.map(value => <option key={value} value={value}>{roleLabels[value]}</option>)}
    </select>
    <ChevronDown aria-hidden="true" size={15} strokeWidth={1.55} />
  </span>
}

export function ManageAccess({ access, phone, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  const addSearch = useRef<HTMLInputElement>(null)
  const copyField = useRef<HTMLInputElement>(null)
  const requests = pendingRequests(access)
  const [view, setView] = useState<'people' | 'requests'>(() => requests.length ? 'requests' : 'people')
  const [adding, setAdding] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const dragStart = useRef<number | null>(null)
  const [query, setQuery] = useState('')
  const [selection, setSelection] = useState<PersonId[]>([])
  const [role, setRole] = useState<Role>('viewer')
  const [removing, setRemoving] = useState<PersonId>()
  const [notice, setNotice] = useState('')
  const [copied, setCopied] = useState(false)
  const [showLink, setShowLink] = useState(false)
  const [requestRoles, setRequestRoles] = useState<Partial<Record<PersonId, Role>>>({})
  const canAdd = personIds.filter(person => person !== 'owner' && !access.grants[person])
  const selected = selection.filter(person => canAdd.includes(person))
  const search = searchKey(query.trim())
  const matching = canAdd.filter(person => searchKey(people[person].name + ' ' + people[person].email).includes(search))
  const visiblePeople = canAdd.filter(id => matching.includes(id) || selected.includes(id))
  const approved = personIds.filter(person => person !== 'owner' && access.grants[person])
  const link = new URL(reviewPath, location.origin).href

  useLayoutEffect(() => {
    const panel = dialog.current
    if (!panel) return
    if (panel.open) panel.close()
    if (phone) panel.showModal()
    else panel.show()
    heading.current?.focus({ preventScroll: true })
  }, [phone])

  useLayoutEffect(() => {
    if (!adding) return
    if (phone) heading.current?.focus({ preventScroll: true })
    else addSearch.current?.focus()
  }, [adding, phone])

  useLayoutEffect(() => {
    if (showLink) copyField.current?.focus()
  }, [showLink])

  function chooseTab(next: 'people' | 'requests') {
    setView(next)
    setAdding(false)
    setRemoving(undefined)
  }

  function approve(id: PersonId, approvedRole: Role) {
    grantAccess([id], approvedRole)
    setNotice(people[id].name + ' now has ' + roleLabels[approvedRole].toLowerCase() + ' access.')
    if (requests.length <= 1) {
      setView('people')
      heading.current?.focus({ preventScroll: true })
    }
  }

  function closeAdd() {
    setAdding(false)
    setExpanded(false)
    setQuery('')
    setSelection([])
    setRole('viewer')
    requestAnimationFrame(() => {
      const target = addButton.current
      if (target && !target.disabled) target.focus()
      else heading.current?.focus()
    })
  }

  function togglePerson(id: PersonId, checked: boolean) {
    if (checked && matching.length === 1) setQuery('')
    setSelection(previous => checked ? [...previous.filter(person => person !== id), id] : previous.filter(person => person !== id))
  }

  function grantSelection() {
    const granted = grantAccess(selected, role, { newOnly: true })
    if (granted === 0) {
      setNotice('The selected people already have access.')
      return
    }
    setNotice(granted === 1 ? 'Access granted to 1 person.' : `Access granted to ${granted} people.`)
    closeAdd()
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setNotice('Link copied.')
    } catch {
      setShowLink(true)
      setNotice('Select and copy the review link.')
    }
  }

  return <dialog ref={dialog} className={adding ? 'access-panel access-picker inbox-drawer' : 'access-panel'}
    data-size={expanded ? 'expanded' : 'medium'} aria-labelledby="manage-access-heading"
    data-review-occluder data-reveal-boundary
    onCancel={event => { event.preventDefault(); onClose() }}
    onKeyDown={event => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.stopPropagation()
      event.preventDefault()
      onClose()
    }}
    onClick={event => {
      if (!phone || event.target !== event.currentTarget) return
      if (event.clientY < event.currentTarget.getBoundingClientRect().top) onClose()
    }}>
    {adding && phone && <div aria-hidden="true" className="grid h-5 shrink-0 touch-none cursor-ns-resize place-items-center"
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId)
        dragStart.current = event.clientY
      }}
      onPointerUp={event => {
        if (dragStart.current === null) return
        const delta = event.clientY - dragStart.current
        dragStart.current = null
        if (Math.abs(delta) >= 28) setExpanded(delta < 0)
      }}
      onPointerCancel={() => { dragStart.current = null }}>
      <span className="h-1 w-[34px] rounded-control bg-border" />
    </div>}
    <header className="access-panel-head">
      {adding && <IconButton icon="left" label="Back to people" className="access-back-button" onClick={closeAdd} />}
      <div>
        <h2 ref={heading} tabIndex={-1} id="manage-access-heading" className="inbox-heading">{adding ? 'Add people' : 'Manage access'}</h2>
        {!adding && <p>{artifactTitle}</p>}
      </div>
      {adding && phone && <IconButton icon={expanded ? 'minimize' : 'maximize'}
        label={expanded ? 'Show less of Add people' : 'Expand Add people'}
        onClick={() => setExpanded(!expanded)} />}
      <IconButton icon="close" label="Close access panel" onClick={onClose} />
    </header>
    {!adding && <PanelFilters<'people' | 'requests'> label="Access lists" current={view} onChange={chooseTab} className="mx-4"
      options={[
        { value: 'people', label: 'People', count: approved.length + 1 },
        { value: 'requests', label: 'Requests', count: requests.length },
      ]} />}
    <div className="access-panel-body">
      {adding && <form id="access-add-form" className="access-add" onSubmit={event => {
        event.preventDefault()
        if (selected.length) grantSelection()
      }}>
        <label className="access-person-search">
          <span className="sr-only">Search people by name or email</span>
          <Search aria-hidden="true" size={17} strokeWidth={1.55} />
          <input ref={addSearch} type="search" className="review-field" value={query}
            placeholder="Search by name or email" autoComplete="off"
            onChange={event => setQuery(event.target.value)}
            onKeyDown={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.preventDefault() }} />
        </label>
        <fieldset className="access-person-results">
          <legend className="sr-only">People to add</legend>
          {visiblePeople.map(id => <label key={id} className="access-person-result">
            <Person person={id} />
            <input type="checkbox" checked={selected.includes(id)} onChange={event => togglePerson(id, event.target.checked)} />
          </label>)}
          {!matching.length && <p className="access-no-people" role="status">{canAdd.length ? 'No people match your search.' : 'Everyone in the directory already has access.'}</p>}
        </fieldset>
        <div className="access-batch-role">
          <label htmlFor="access-batch-role">Role</label>
          <RoleSelect id="access-batch-role" label="Role for selected people" role={role} onRole={setRole} />
          <span className="access-role-detail">{roleDescriptions[role]}</span>
        </div>
      </form>}
      {!adding && view === 'people' && <>
        <div className="access-scope">
          <LockKeyhole aria-hidden="true" size={18} strokeWidth={1.55} />
          <div><strong>Specific people</strong><span>Only people listed here can open this link.</span></div>
        </div>
        <ul className="access-people">
          <li className="access-grant"><Person person="owner" /><span className="access-owner">Owner</span></li>
          {approved.map(id => {
            const approvedRole = access.grants[id]
            if (!approvedRole) return null
            return <li key={id} className="access-grant">
              <Person person={id} />
              <div className="access-grant-controls">
                <RoleSelect label={`Role for ${people[id].name}`} role={approvedRole} short onRole={next => {
                  grantAccess([id], next)
                  setNotice(people[id].name + ' is now a ' + roleLabels[next].toLowerCase() + '.')
                }} />
                <IconButton icon="more" label={`Access actions for ${people[id].name}`}
                  aria-expanded={removing === id} onClick={() => setRemoving(removing === id ? undefined : id)} />
              </div>
              {removing === id && <div role="group" aria-label={`Remove ${people[id].name}`} className="access-remove">
                <p>Remove access for {people[id].name}? They will lose access to this review.</p>
                <div className="access-actions">
                  <ReviewButton onClick={() => setRemoving(undefined)}>Cancel</ReviewButton>
                  <ReviewButton primary onClick={() => {
                    revokeAccess(id)
                    setRemoving(undefined)
                    setNotice(people[id].name + ' no longer has access.')
                    heading.current?.focus({ preventScroll: true })
                  }}>Remove access</ReviewButton>
                </div>
              </div>}
            </li>
          })}
        </ul>
        <ReviewButton ref={addButton} className="access-add-button" disabled={canAdd.length === 0}
          onClick={() => { setAdding(true); setRemoving(undefined); setNotice('') }}>
          <UserRoundPlus aria-hidden="true" size={17} strokeWidth={1.55} /> Add people
        </ReviewButton>
      </>}
      {!adding && view === 'requests' && (requests.length ? <ul className="access-requests">
        {requests.map(id => {
          const request = access.requests[id]
          const selected = requestRoles[id] ?? 'commenter'
          return <li key={id}>
            <Person person={id} />
            {request?.note && <p className="access-note">{request.note}</p>}
            <div className="access-request-approval">
              <RoleSelect label={`Role for ${people[id].name}`} role={selected}
                onRole={role => setRequestRoles(previous => ({ ...previous, [id]: role }))} />
              <span className="access-role-detail">{roleDescriptions[selected]}</span>
            </div>
            <div className="access-actions">
              <ReviewButton onClick={() => {
                declineRequest(id)
                setNotice('Request from ' + people[id].name + ' declined.')
                heading.current?.focus({ preventScroll: true })
              }}>Decline</ReviewButton>
              <ReviewButton primary onClick={() => approve(id, selected)}>Approve</ReviewButton>
            </div>
          </li>
        })}
      </ul> : <div className="access-empty">
        <Check aria-hidden="true" size={22} strokeWidth={1.55} />
        <h3>No pending requests</h3>
        <p>New requests for this review appear here.</p>
      </div>)}
    </div>
    {adding ? <footer className="access-panel-foot">
      <span role="status">{notice || `${selected.length} selected`}</span>
      <div className="access-actions">
        <ReviewButton onClick={closeAdd}>Cancel</ReviewButton>
        <ReviewButton primary type="submit" form="access-add-form" disabled={!selected.length}>Grant access</ReviewButton>
      </div>
    </footer> : <footer className="access-panel-foot">
      <span role="status">{notice}</span>
      <ReviewButton className="access-copy" onClick={() => void copyLink()}>
        {copied ? <Check aria-hidden="true" size={16} strokeWidth={1.55} /> : <Link2 aria-hidden="true" size={16} strokeWidth={1.55} />}
        {copied ? 'Link copied' : 'Copy link'}
      </ReviewButton>
      {showLink && <input ref={copyField} aria-label="Review link" className="review-field"
        onFocus={event => event.target.select()} readOnly value={link} />}
    </footer>}
  </dialog>
}
