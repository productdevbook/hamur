/**
 * A key's cap: the site's button, link, choice and drawn key. It is a `<button>` with `onClick`, a
 * link with `href`, else a `<kbd>` that only names a key. `name` is a key of a keyboard table
 * (`ArrowDown`) and gives the legend and the width; `children` write a legend of their own.
 */
import type { ComponentProps, CSSProperties, ReactNode } from 'react'
import { KEYS } from '../lib/key-names'
import { Icon, type IconName } from './icons'

const ARROWS: Record<string, IconName> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
}

interface CapLook {
  name?: string
  children?: ReactNode
  /** The cap's height in pixels: 52 without it, 34 for a `<kbd>`. */
  size?: number
  /** The width in heights; the legend sets it without one. */
  width?: number
  /** The wall's color: a key that answers, or the one that is chosen. */
  lit?: boolean
  /** A key that does nothing now. */
  off?: boolean
}

type CapProps = CapLook &
  Omit<ComponentProps<'button'>, 'name' | 'children' | 'ref'> & {
    href?: string
    download?: boolean
  }

const widthOf = (name: string | undefined, children: ReactNode) => {
  if (name && KEYS[name]) return KEYS[name].width
  const legend = children ?? name
  return typeof legend === 'string' && legend.length > 1
    ? Math.max(1.2, legend.length * 0.3 + 0.5)
    : legend === undefined || typeof legend === 'string'
      ? 1
      : undefined
}

export function Cap({
  name,
  children,
  size,
  width,
  lit,
  off,
  href,
  className,
  style,
  ...rest
}: CapProps) {
  const w = width ?? widthOf(name, children)
  const props = {
    className: className ? `u-cap ${className}` : 'u-cap',
    'data-lit': lit ? '' : undefined,
    'data-off': off ? '' : undefined,
    style: {
      ...(size ? { '--u': `${size}px` } : {}),
      ...(w ? { '--w': w } : { width: 'auto' }),
      ...style,
    } as CSSProperties,
  }
  const arrow = name && ARROWS[name]
  const legend = children ?? (
    <>
      {arrow ? <Icon name={arrow} /> : name && (KEYS[name]?.label ?? name)}
      {arrow && !rest['aria-label'] && <span className="sr">{name}</span>}
    </>
  )
  if (href !== undefined)
    return (
      <a {...(rest as ComponentProps<'a'>)} {...props} href={href}>
        {legend}
      </a>
    )
  if (rest.onClick || rest.type)
    return (
      <button type="button" {...rest} {...props}>
        {legend}
      </button>
    )
  return (
    <kbd {...(rest as ComponentProps<'kbd'>)} {...props}>
      {legend}
    </kbd>
  )
}

/** A chord of a keyboard table, as small caps. */
export function Chord({ keys }: { keys: string[] }) {
  return (
    <span className="u-chord">
      {keys.map((key) => (
        <Cap key={key} name={key} />
      ))}
    </span>
  )
}
