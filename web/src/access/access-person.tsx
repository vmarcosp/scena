import type { Person as Identity } from './hosted-api'

export function Person({ person }: { person: Identity }) {
  const name = person.name || person.email || 'Unnamed account'
  const initials = name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join('').toLocaleUpperCase()
  return <span className="access-person">
    <span className="access-avatar" aria-hidden="true">{initials}</span>
    <span className="access-person-text">
      <strong>{name}</strong>
      {person.email && <span>{person.email}</span>}
    </span>
  </span>
}
