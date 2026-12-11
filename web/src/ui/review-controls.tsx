import { Button } from '@base-ui/react/button'
import type { Ref } from 'react'

export const buttonClass = 'review-button min-h-11 min-w-11 max-w-full touch-manipulation ' +
  'rounded-control px-2 py-1 [overflow-wrap:anywhere]'

const glyphs = {
  sun: 'M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4m0-12.8L17 7M7 17l-1.4 1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  moon: 'M20.8 14.4A9 9 0 0 1 9.6 3.2 9 9 0 1 0 20.8 14.4Z',
  file: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Zm0 0v6h6M8 13h8m-8 4h5',
  quote: 'M10 11H5a5 5 0 0 1 5-5m-5 5v6h5v-6m9 0h-5a5 5 0 0 1 5-5m-5 5v6h5v-6',
  search: 'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0ZM16 16l4 4',
  comment: 'M4 5h16v11H9l-5 4V5Zm5 5.5h6m-3-3v6',
  threads: 'M4 5h16v11H9l-5 4V5Zm4 4h8m-8 3h5',
  up: 'm6 15 6-6 6 6',
  down: 'm6 9 6 6 6-6',
  maximize: 'M8 4H4v4m12-4h4v4M4 16v4h4m12 0h4v-4',
  minimize: 'M4 8h4V4m12 4h-4V4M4 16h4v4m12-4h-4v4',
  left: 'm14 6-6 6 6 6',
  right: 'm10 6 6 6-6 6',
  close: 'm6 6 12 12M18 6 6 18',
  check: 'm5 12 4 4L19 6',
  reopen: 'M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3',
  more: 'M5 12h.1m6.9 0h.1m6.9 0h.1',
  text: 'M4 7V4h16v3M12 4v16m-4 0h8',
}

type IconName = keyof typeof glyphs

export function Icon({ name }: { name: IconName }) {
  return <svg aria-hidden="true" className="pointer-events-none size-[18px] shrink-0"
    viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'more' ? 3 : 1.55}
    strokeLinecap="round" strokeLinejoin="round">
    <path d={glyphs[name]} />
  </svg>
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
