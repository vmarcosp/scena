import { Button } from '@base-ui/react/button'
import {
  Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Ellipsis, FileText,
  MapPinOff, Maximize, MessageSquarePlus, MessagesSquare, Minimize, Moon, Quote, Search, Sun, Type, Undo2, X,
} from 'lucide-react'
import type { Ref } from 'react'

export const buttonClass = 'review-button min-h-11 min-w-11 max-w-full touch-manipulation ' +
  'rounded-control px-2 py-1 [overflow-wrap:anywhere]'

const icons = {
  sun: Sun,
  moon: Moon,
  file: FileText,
  quote: Quote,
  search: Search,
  comment: MessageSquarePlus,
  threads: MessagesSquare,
  up: ChevronUp,
  down: ChevronDown,
  maximize: Maximize,
  minimize: Minimize,
  left: ChevronLeft,
  right: ChevronRight,
  close: X,
  check: Check,
  reopen: Undo2,
  more: Ellipsis,
  locationUnconfirmed: MapPinOff,
  text: Type,
}

type IconName = keyof typeof icons

export function Icon({ name }: { name: IconName }) {
  const Glyph = icons[name]
  return <Glyph aria-hidden="true" size={18} strokeWidth={1.55}
    className="pointer-events-none shrink-0" />
}

type ReviewButtonProps = Omit<Button.Props, 'className'> & {
  ref?: Ref<HTMLButtonElement>
  primary?: boolean
  className?: string
}

export function ReviewButton({ primary, className = '', ...props }: ReviewButtonProps) {
  return <Button className={buttonClass + (primary ? ' review-button-primary font-[650]' : '') + ' ' + className}
    {...props} />
}

export function IconButton({ icon, label, tooltip, className = '', children, ...props }:
  ReviewButtonProps & { icon: IconName, label: string, tooltip?: string }) {
  return <ReviewButton aria-label={label} data-tip={tooltip} className={
    'inline-flex items-center justify-center gap-1 px-0 ' + className
  } {...props}>
    <Icon name={icon} />{children}
  </ReviewButton>
}

export function UnconfirmedLocation() {
  return <span role="img" aria-label="Location unconfirmed" title="Location unconfirmed"
    className="inline-flex shrink-0 items-center px-1 text-muted">
    <Icon name="locationUnconfirmed" />
  </span>
}
