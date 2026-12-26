/**
 * What the pages are made of: the wall at the top of a page, the case that holds its controls, a
 * section, a code block, a command, steps. Their styles are ui.css's `u-` classes.
 */
import { Button } from '@hamur/ui-react/button'
import { useRef, useState, useEffect, type ComponentProps, type ReactNode, type Ref } from 'react'
import { useRouter } from '@hamur/adapter-react'
import { useShortcuts } from '../lib/shortcuts'
import { Cap } from './Cap'
import { Code } from './Code'
import type { TocItem } from './Rail'
import { useScrollStop } from './ScrollBox'
import { useCopyText } from './Toasts'

/**
 * The colored head of a page. `children` are what stands on its lower edge: a `Case join`, or the
 * stage of a component's page.
 */
export function Wall({
  crumb,
  title,
  lead,
  actions,
  compact,
  children,
}: {
  /** The links above the title. */
  crumb?: ReactNode
  title: ReactNode
  lead?: ReactNode
  /** The buttons beside the title (`u-act`). */
  actions?: ReactNode
  /** A smaller title, for a page whose stage has to be in view with it. */
  compact?: boolean
  children?: ReactNode
}) {
  return (
    <header className="u-wall" data-compact={compact ? '' : undefined}>
      <div className="u-wall-head">
        {crumb && <div className="u-crumb">{crumb}</div>}
        <div className="u-wall-title">
          <h1>{title}</h1>
          {actions}
        </div>
        {lead && <p className="u-lead">{lead}</p>}
      </div>
      {children}
    </header>
  )
}

/** The dark case that holds a page's keys and controls. `join` sets it on the wall's lower edge. */
export function Case({
  join,
  className,
  ...rest
}: { join?: boolean; ref?: Ref<HTMLDivElement> } & ComponentProps<'div'>) {
  return (
    <div
      {...rest}
      className={className ? `u-case ${className}` : 'u-case'}
      data-join={join ? '' : undefined}
    />
  )
}

/** A page's contents as numbered keys, on the wall: 1 to 9 go to a section. */
export function TocCase({ items }: { items: TocItem[] }) {
  const board = useRef<HTMLElement>(null)
  const { navigate } = useRouter()
  const top = items.filter((item) => !item.depth)
  useShortcuts(board, (key) => {
    const item = /^[1-9]$/.test(key) ? top[Number(key) - 1] : undefined
    if (item) void navigate(`#${item.id}`)
    return !!item
  })
  return (
    <nav ref={board} className="u-case u-toc-case" data-join="" aria-label="Sections">
      {top.map((item, i) => (
        <a key={item.id} href={`#${item.id}`}>
          <Cap size={44} data-key={i < 9 ? i + 1 : undefined} aria-hidden="true">
            {String(i + 1)}
          </Cap>
          <span>{item.label}</span>
        </a>
      ))}
    </nav>
  )
}

export function Section({
  id,
  title,
  children,
}: {
  id: string
  title: string
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id} data-section-id={id}>
      <h2 id={id} className="u-h2">
        {title}
      </h2>
      {children}
    </section>
  )
}

/** Copies `text` (or what a call to it gives) and says so in a toast and on the button. */
export function CopyButton({
  text,
  said,
  children = 'Copy',
  done: doneText = 'Copied',
  className = 'u-copy',
  onCopied,
  ...rest
}: {
  text: string | (() => string)
  /** The toast: "Install command copied". */
  said?: string
  children?: ReactNode
  /** What the button says for a moment after the copy. */
  done?: string
  onCopied?: () => void
} & Omit<ComponentProps<typeof Button>, 'children' | 'className'> & { className?: string }) {
  const copy = useCopyText()
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!done) return
    const timer = setTimeout(() => setDone(false), 1800)
    return () => clearTimeout(timer)
  }, [done])
  return (
    <Button
      {...rest}
      disabled={text === '' || rest.disabled}
      className={className}
      onClick={() =>
        void copy(typeof text === 'string' ? text : text(), said).then((ok) => {
          setDone(ok)
          if (ok) onCopied?.()
        })
      }
    >
      {done ? doneText : children}
    </Button>
  )
}

/** One command with its Copy. */
export function Command({ command, label = 'Command' }: { command: string; label?: string }) {
  const code = useRef<HTMLElement>(null)
  useScrollStop(code, label)
  return (
    <div className="u-cmd" data-ui-command="">
      <code ref={code}>{command}</code>
      <CopyButton text={command} said={`${label} copied`} />
    </div>
  )
}

/**
 * A code block. With `name` or `tabs` it has a bar; `tabs` stand at its start (the framework tabs
 * of a component's page). `id` names the code for a control outside it.
 */
export function CodeBlock({
  code,
  lang,
  name,
  tabs,
  id,
  onCopied,
}: {
  code: string
  lang: string
  /** The file's name. */
  name?: string
  tabs?: ReactNode
  id?: string
  onCopied?: () => void
}) {
  const copy = (
    <CopyButton text={code} said={name ? `${name} copied` : undefined} onCopied={onCopied} />
  )
  return (
    <div className="u-codeblock" data-bar={name || tabs ? '' : undefined}>
      {name || tabs ? (
        <div className="u-codebar">
          {tabs}
          <span className="u-codename">{name}</span>
          {copy}
        </div>
      ) : (
        copy
      )}
      <Code code={code} lang={lang} id={id} />
    </div>
  )
}

/** Numbered steps, each a `<li>` with a heading. */
export const Steps = ({ children }: { children: ReactNode }) => (
  <ol className="u-steps">{children}</ol>
)
