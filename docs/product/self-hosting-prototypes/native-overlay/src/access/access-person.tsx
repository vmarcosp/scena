import { people } from './demo-state'
import type { PersonId } from './demo-state'

export function Person({ person }: { person: PersonId }) {
  const { initials, name, email } = people[person]
  return <span className="access-person">
    <span className="access-avatar" aria-hidden="true">{initials}</span>
    <span className="access-person-text">
      <strong>{name}</strong>
      <span>{email}</span>
    </span>
  </span>
}
