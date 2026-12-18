/**
 * `/ui/create`'s builder: the choices in a sidebar of their own, the theme on live components, and
 * the command that adds it. The theme is one `<style>` (`liveCss`) that goes with the page, and the
 * site's own light and dark are the preview's.
 */
import { Button } from '@hamur/ui-react/button'
import { DirectionProvider } from '@hamur/ui-react/direction-provider'
import { Menu } from '@hamur/ui-react/menu'
import { Popover } from '@hamur/ui-react/popover'
import { useRouter } from '@hamur/adapter-react'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { frameworks } from '../../../ui-showcase/src/site'
import { useCopyText } from '../components/LivePreview'
import { MARK } from '../lib/brand'
import { byBoardOrder } from '../lib/live'
import { useTheme } from '../lib/theme'
import { useUiFramework } from '../lib/ui-framework'
import {
  BASES,
  FONTS,
  ICONS,
  ORDER,
  PRESETS,
  START,
  STYLES,
  codeOf,
  colorsOf,
  componentsCommand,
  contrast,
  liveCss,
  parseCode,
  shuffled,
  type Choice,
  type Config,
  type CreateData,
} from '../lib/ui-create'
import { CARDS } from './cards'
import { Components } from './Components'
import { CodeWindow, FindWindow, OpenWindow, Segments } from './dialogs'
import { IconContext, usePreviewIcons } from './icons'
import { GROUPS, Look, OPTIONS, TITLES, ThemeLook, cap, hueName, type Row } from './options'
import { Screens } from './Screens'

const PATHS = {
  menu: 'M4 6h16M4 12h16M4 18h16',
  shuffle: 'M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5',
  locked: 'M7 11V7a5 5 0 0 1 10 0v4M5 11h14v10H5z',
  unlocked: 'M7 11V7a5 5 0 0 1 9.9-1M5 11h14v10H5z',
  undo: 'M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  redo: 'm15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13',
  search: 'M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0M21 21l-4.3-4.3',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4',
  moon: 'M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9',
  close: 'M18 6 6 18M6 6l12 12',
}
const Glyph = ({ name }: { name: keyof typeof PATHS }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="uc-glyph">
    <path d={PATHS[name]} />
  </svg>
)

interface Saved {
  name: string
  code: string
}
const SAVED = 'ui-create-saved'

function useSaved() {
  const [saved, setSaved] = useState<Saved[]>(() => {
    try {
      const list = JSON.parse(localStorage.getItem(SAVED) ?? '[]') as Saved[]
      return list.filter(({ code }) => parseCode(code))
    } catch {
      return []
    }
  })
  const change = (next: Saved[]) => {
    setSaved(next)
    try {
      localStorage.setItem(SAVED, JSON.stringify(next))
    } catch {
      // The list still holds for this visit.
    }
  }
  return [saved, change] as const
}

/** The theme, its history, and its code in the address. */
function useConfig() {
  const { navigate } = useRouter()
  const [state, setState] = useState(() => {
    const code = new URLSearchParams(window.location.search).get('c')
    return {
      now: (code && parseCode(code)) || START,
      past: [] as Config[],
      next: [] as Config[],
      merging: false,
    }
  })
  const { now, past, next } = state
  const code = codeOf(now)
  useEffect(() => {
    const url = new URL(window.location.href)
    if ((url.searchParams.get('c') ?? codeOf(START)) === code) return
    url.searchParams.set('c', code)
    void navigate(url.pathname + url.search, { replace: true, shallow: true, scroll: false })
  }, [code, navigate])
  return {
    config: now,
    code,
    canUndo: past.length > 0,
    canRedo: next.length > 0,
    /** `merge` puts a run of edits (a color being dragged) in one step of the history. */
    commit: (patch: Partial<Config>, merge = false) =>
      setState((s) => {
        const config = { ...s.now, ...patch }
        if (codeOf(config) === codeOf(s.now)) return s
        const kept = merge && s.merging ? s.past : [...s.past, s.now].slice(-50)
        return { now: config, past: kept, next: [], merging: merge }
      }),
    undo: () =>
      setState((s) =>
        s.past.length
          ? {
              now: s.past.at(-1)!,
              past: s.past.slice(0, -1),
              next: [s.now, ...s.next],
              merging: false,
            }
          : s,
      ),
    redo: () =>
      setState((s) =>
        s.next.length
          ? { now: s.next[0], past: [...s.past, s.now], next: s.next.slice(1), merging: false }
          : s,
      ),
  }
}

/** The arrow keys, Home and End move along a list of buttons. */
function moveFocus(event: KeyboardEvent<HTMLElement>) {
  const step = { ArrowDown: 1, ArrowUp: -1, Home: -Infinity, End: Infinity }[event.key]
  if (step === undefined || event.target instanceof HTMLInputElement) return
  const buttons = [...event.currentTarget.querySelectorAll('button')]
  const at = buttons.indexOf(event.target as HTMLButtonElement)
  event.preventDefault()
  buttons[Math.min(buttons.length - 1, Math.max(0, at + step))]?.focus()
}

function Choose({
  label,
  title,
  value,
  look,
  open,
  onOpenChange,
  locked,
  onLock,
  children,
}: {
  label: string
  title: string
  value: string
  look: ReactNode
  open: boolean
  onOpenChange: (open: boolean) => void
  locked: boolean
  onLock: () => void
  children: ReactNode
}) {
  const popup = useRef<HTMLDivElement>(null)
  const lockLabel = `${locked ? 'Unlock' : 'Lock'} ${label.toLowerCase()}`
  return (
    <div className="uc-row" data-open={open || undefined}>
      <Popover.Root open={open} onOpenChange={onOpenChange}>
        <Popover.Trigger className="uc-pick">
          <span className="uc-pick-label">{label}</span>
          <span className="uc-pick-value">{value}</span>
          {look}
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner
            className="uc-popper"
            side="right"
            align="start"
            sideOffset={16}
            collisionPadding={12}
          >
            <Popover.Popup
              ref={popup}
              className="uc-layer uc-popup"
              initialFocus={() =>
                popup.current?.querySelector<HTMLElement>('[aria-pressed="true"]') ?? true
              }
            >
              <Popover.Title className="uc-popup-title">{title}</Popover.Title>
              {children}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
      <button
        type="button"
        className="uc-lock"
        aria-pressed={locked}
        aria-label={lockLabel}
        title={lockLabel}
        onClick={onLock}
      >
        <Glyph name={locked ? 'locked' : 'unlocked'} />
      </button>
    </div>
  )
}

function Choice({
  name,
  note,
  look,
  selected,
  onPick,
  onTry,
}: {
  name: string
  note?: string
  look: ReactNode
  selected: boolean
  onPick: () => void
  onTry: () => void
}) {
  return (
    <button
      type="button"
      className="uc-option"
      aria-pressed={selected}
      onClick={onPick}
      onPointerEnter={(event) => event.pointerType === 'mouse' && onTry()}
      onFocus={onTry}
    >
      {look}
      <span>
        {name}
        {note && <small>{note}</small>}
      </span>
    </button>
  )
}

const CHECKS: [label: string, text: string, ground: string][] = [
  ['Text', 'foreground', 'background'],
  ['Muted', 'muted-foreground', 'card'],
  ['Button', 'primary-foreground', 'primary'],
]
const WIDTHS = [
  ['full', 'Full'],
  ['768px', 'Tablet'],
  ['390px', 'Phone'],
] as const
type Page = 'app' | 'screens' | 'parts' | 'components'

export function Creator({ data }: { data: CreateData }) {
  const { config, code, canUndo, canRedo, commit, undo, redo } = useConfig()
  const [trying, setTrying] = useState<Partial<Config>>({})
  const [comparing, setComparing] = useState(false)
  const [open, setOpen] = useState<Row | 'preset' | null>(null)
  const [locks, setLocks] = useState<Partial<Record<Choice, boolean>>>({})
  const [turns, setTurns] = useState(0)
  const [saved, setSaved] = useSaved()
  const [page, setPage] = useState<Page>('app')
  const [only, setOnly] = useState('')
  const [rtl, setRtl] = useState(false)
  const [width, setWidth] = useState<string>('full')
  const [shown, setShown] = useState<'code' | 'open' | 'find' | null>(null)
  const [manager, setManager] = useState(3)
  const [tint, setTint] = useState<string | null>(null)
  const [fw, setFramework] = useUiFramework()
  const [mode, toggleMode] = useTheme()
  const copy = useCopyText()

  const c: Config = comparing ? START : { ...config, ...trying }
  const css = useMemo(() => liveCss(c, data.bases), [codeOf(c), data.bases])
  const library = ICONS[c.icons][0]
  usePreviewIcons(library)

  const pick = (patch: Partial<Config>) => {
    commit(patch)
    setTrying({})
    setComparing(false)
    setOpen(null)
    setTint(null)
  }
  const openRow = (row: Row | 'preset', next: boolean) => {
    setOpen(next ? row : null)
    setTrying({})
    setComparing(false)
    setTint(null)
  }
  const shuffle = (rows?: Choice[]) => {
    pick(shuffled(config, (key) => !locks[key] && (!rows || rows.includes(key))))
    setTurns((n) => n + 1)
  }
  const reset = () => {
    pick(START)
    setLocks({})
  }
  const step = (move: () => void) => {
    move()
    setTrying({})
    setComparing(false)
  }
  const show = (name: string) => {
    setOnly(name)
    setShown(null)
  }

  const keys = useRef<(event: globalThis.KeyboardEvent) => void>(() => {})
  keys.current = (event) => {
    const command = event.metaKey || event.ctrlKey
    const key = event.key.toLowerCase()
    if (event.defaultPrevented || event.altKey) return
    if (command && key === 'k') {
      event.preventDefault()
      setShown('find')
      return
    }
    const at = event.target as HTMLElement
    if (shown || at.closest('input, textarea, select, [contenteditable], [role="menu"]')) return
    if (command && key === 'z') {
      event.preventDefault()
      step(event.shiftKey ? redo : undo)
    } else if (command) return
    else if (key === 'r' && event.shiftKey) reset()
    else if (key === 'r') shuffle()
    else if (key === 'o') {
      event.preventDefault()
      setShown('open')
    } else if (key === 'd') toggleMode()
  }
  useEffect(() => {
    const listen = (event: globalThis.KeyboardEvent) => keys.current(event)
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [])

  const themes = [
    ...saved.map(({ name, code: own }) => ({ name, config: parseCode(own)!, own: true })),
    ...PRESETS.map(([name, preset]) => ({
      name,
      config: { ...preset, pointer: config.pointer },
      own: false,
    })),
  ]
  const theme = themes.find((t) => codeOf(t.config) === code)
  const start = { ...START, pointer: config.pointer }
  const colors = colorsOf(c, mode, data.bases)
  const badTint = tint !== null && tint.trim() !== '' && !/^#?[0-9a-f]{6}$/i.test(tint.trim())
  const brandNote = badTint
    ? 'Six digits, like #b4532a.'
    : !config.brand
      ? 'Any color works. It goes into the code.'
      : colorsOf(config, mode, data.bases).primary === config.brand
        ? `Used as it is in ${mode} mode.`
        : `${mode === 'dark' ? 'Lightened' : 'Darkened'} a little so it stands out in ${mode} mode.`
  const tintTo = (text: string) => {
    setTint(text)
    const hex = /^#?([0-9a-f]{6})$/i.exec(text.trim())
    if (hex) {
      setTrying({})
      commit({ brand: `#${hex[1].toLowerCase()}` }, true)
    }
  }
  const cards = CARDS.filter((card) => (only ? card.names.includes(only) : card.page === page))
  const allLocked = ORDER.every((key) => key === 'pointer' || locks[key])

  const presetRow = (
    <Choose
      label="Start from"
      title="Start from"
      value={theme?.name ?? 'Your own'}
      look={<ThemeLook c={c} data={data} mode={mode} />}
      open={open === 'preset'}
      onOpenChange={(next) => openRow('preset', next)}
      locked={allLocked}
      onLock={() => setLocks(allLocked ? {} : Object.fromEntries(ORDER.map((key) => [key, true])))}
    >
      <div className="uc-options" onKeyDown={moveFocus} onPointerLeave={() => setTrying({})}>
        {themes.map((t, at) => (
          <div key={`${t.own}-${t.name}`}>
            {saved.length > 0 && (at === 0 || at === saved.length) && (
              <p className="uc-option-group">{t.own ? 'Saved by you' : 'Ready made'}</p>
            )}
            <Choice
              name={t.name}
              note={`${STYLES[t.config.style].name}, ${FONTS[t.config.heading][0]}`}
              look={<ThemeLook c={t.config} data={data} mode={mode} />}
              selected={t === theme}
              onPick={() => pick(t.config)}
              onTry={() => setTrying(t.config)}
            />
          </div>
        ))}
      </div>
      {theme?.own && (
        <button
          type="button"
          className="uc-back"
          onClick={() => setSaved(saved.filter(({ code: own }) => own !== code))}
        >
          Remove {theme.name}
        </button>
      )}
    </Choose>
  )

  const row = (key: Row, label: string) => {
    const branded = key === 'accent' && config.brand !== ''
    const back = config[key] !== START[key] || branded
    return (
      <Choose
        key={key}
        label={label}
        title={TITLES[key]}
        value={key === 'accent' && c.brand ? c.brand : OPTIONS[key][c[key]].name}
        look={<Look row={key} at={c[key]} c={c} data={data} mode={mode} />}
        open={open === key}
        onOpenChange={(next) => openRow(key, next)}
        locked={locks[key] === true}
        onLock={() => setLocks({ ...locks, [key]: !locks[key] })}
      >
        {key === 'accent' && (
          <div className="uc-brand">
            <label htmlFor="uc-brand">Your brand color</label>
            <div>
              <input
                type="color"
                aria-label="Pick your brand color"
                value={config.brand || '#b4532a'}
                onChange={(event) => tintTo(event.currentTarget.value)}
              />
              <input
                id="uc-brand"
                className="uc-input"
                value={tint ?? config.brand}
                placeholder="#b4532a"
                spellCheck={false}
                autoComplete="off"
                aria-invalid={badTint || undefined}
                aria-describedby="uc-brand-note"
                onChange={(event) => tintTo(event.currentTarget.value)}
              />
            </div>
            <p id="uc-brand-note" className="uc-note" data-bad={badTint || undefined}>
              {brandNote}
            </p>
          </div>
        )}
        <div className="uc-options" onKeyDown={moveFocus} onPointerLeave={() => setTrying({})}>
          {OPTIONS[key].map((option, at) => {
            const patch = key === 'accent' ? { accent: at, brand: '' } : { [key]: at }
            const kind = key === 'heading' || key === 'body' ? FONTS[at][1] : ''
            return (
              <div key={option.name}>
                {kind && kind !== FONTS[at - 1]?.[1] && <p className="uc-option-group">{kind}</p>}
                <Choice
                  name={option.name}
                  note={option.note}
                  look={
                    <Look row={key} at={at} c={{ ...config, ...patch }} data={data} mode={mode} />
                  }
                  selected={config[key] === at && !branded}
                  onPick={() => pick(patch)}
                  onTry={() => setTrying(patch)}
                />
              </div>
            )
          })}
        </div>
        {back && (
          <button
            type="button"
            className="uc-back"
            onClick={() =>
              pick(key === 'accent' ? { accent: START.accent, brand: '' } : { [key]: START[key] })
            }
          >
            Back to {OPTIONS[key][START[key]].name}
          </button>
        )}
      </Choose>
    )
  }

  const item = (text: string, hint: string, run: () => void, disabled = false) => (
    <Menu.Item className="uc-menu-item" onClick={run} disabled={disabled}>
      {text}
      <kbd>{hint}</kbd>
    </Menu.Item>
  )

  return (
    <div className="uc" data-ui-create={code}>
      <style data-ui-create-live="">{css}</style>
      <div aria-hidden="true" className="uc-accent" style={{ background: fw.color }} />
      <div className="uc-shell">
        <aside className="uc-side" aria-label="Theme options">
          <header className="uc-head">
            <a href="/" className="uc-logo" aria-label="hamur home">
              <svg
                key={turns}
                data-turned={turns > 0 || undefined}
                width="26"
                height="19"
                viewBox={`0 0 ${MARK.width} ${MARK.height}`}
                aria-hidden="true"
              >
                <path
                  d={MARK.body}
                  fill="var(--bg)"
                  stroke="currentColor"
                  strokeWidth={MARK.bodyStroke}
                  strokeLinejoin="round"
                />
                <path
                  d={MARK.fold}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={MARK.foldStroke}
                  strokeLinecap="round"
                />
              </svg>
              <span aria-hidden="true">hamur</span>
            </a>
            <Menu.Root>
              <Menu.Trigger className="uc-button" data-icon="" aria-label="Menu">
                <Glyph name="menu" />
              </Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner className="uc-popper" align="end" sideOffset={6}>
                  <Menu.Popup className="uc-layer uc-menu">
                    {item('Find a component', '⌘K', () => setShown('find'))}
                    {item('Open a theme', 'O', () => setShown('open'))}
                    {item('Shuffle', 'R', () => shuffle())}
                    {item(mode === 'dark' ? 'Light mode' : 'Dark mode', 'D', toggleMode)}
                    <Menu.Separator className="uc-menu-line" />
                    {item('Undo', '⌘Z', () => step(undo), !canUndo)}
                    {item('Redo', '⇧⌘Z', () => step(redo), !canRedo)}
                    {item('Start over', '⇧R', reset)}
                    <Menu.Separator className="uc-menu-line" />
                    <Menu.LinkItem className="uc-menu-item" href="/ui">
                      Back to UI
                    </Menu.LinkItem>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </header>
          <div className="uc-intro">
            <p>
              UI <span aria-hidden="true">·</span> <b>Create</b>
            </p>
            <h1>Shape your own UI</h1>
          </div>
          <div className="uc-rows">
            {GROUPS.map(({ title, tip, rows }, at) => (
              <div key={title} role="group" aria-label={title} className="uc-group">
                <div className="uc-group-title">
                  <span>{title}</span>
                  <button
                    type="button"
                    aria-label={tip}
                    title={tip}
                    onClick={() => shuffle(rows.map(([key]) => key))}
                  >
                    <Glyph name="shuffle" />
                  </button>
                </div>
                {at === 0 && presetRow}
                {rows.map(([key, label]) => row(key, label))}
              </div>
            ))}
          </div>
          <footer className="uc-foot">
            <div className="uc-code">
              <code>{code}</code>
              <button type="button" onClick={() => void copy(code, 'Code copied')}>
                Copy
              </button>
            </div>
            <div className="uc-actions">
              <Button
                className="uc-button"
                data-icon=""
                aria-label="Undo"
                disabled={!canUndo}
                onClick={() => step(undo)}
              >
                <Glyph name="undo" />
              </Button>
              <Button
                className="uc-button"
                data-icon=""
                aria-label="Redo"
                disabled={!canRedo}
                onClick={() => step(redo)}
              >
                <Glyph name="redo" />
              </Button>
              <Button className="uc-button" onClick={() => setShown('open')}>
                Open
              </Button>
              <Button className="uc-button" onClick={() => shuffle()}>
                Shuffle
              </Button>
            </div>
            <Button className="uc-button" data-primary="" onClick={() => setShown('code')}>
              Get the code
            </Button>
          </footer>
        </aside>

        <main className="uc-stage">
          <div className="uc-bar">
            <div role="group" aria-label="Framework" className="uc-frameworks">
              {byBoardOrder(frameworks).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={f.id === fw.id}
                  onClick={() => setFramework(f.id)}
                >
                  <span aria-hidden="true" style={{ background: f.color }} />
                  {f.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="uc-find"
              aria-label="Find a component"
              onClick={() => setShown('find')}
            >
              <Glyph name="search" />
              <span>Find a component</span>
            </button>
            <Segments
              label="Preview"
              options={[
                ['app', 'App'],
                ['screens', 'Screens'],
                ['parts', 'Parts'],
                ['components', 'Components'],
              ]}
              value={only ? null : page}
              onChange={(next: Page) => {
                setPage(next)
                setOnly('')
              }}
            />
            <button
              type="button"
              className="uc-button"
              data-quiet=""
              aria-pressed={rtl}
              title="Right to left"
              onClick={() => setRtl(!rtl)}
            >
              RTL
            </button>
            <button
              type="button"
              className="uc-button"
              data-icon=""
              aria-pressed={mode === 'dark'}
              aria-label="Dark mode"
              onClick={toggleMode}
            >
              <Glyph name={mode === 'dark' ? 'sun' : 'moon'} />
            </button>
          </div>

          <div className="uc-summary">
            <p>
              <b>{comparing ? 'Default theme' : (theme?.name ?? 'Your own')}</b>
              <span>
                {[
                  STYLES[c.style].name,
                  cap(BASES[c.base]),
                  c.brand || hueName(c.accent),
                  FONTS[c.heading][0],
                ].join(', ')}
              </span>
            </p>
            <dl aria-label="Contrast">
              {CHECKS.map(([label, text, ground]) => {
                const ratio = contrast(colors[text], colors[ground])
                const grade = ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : 'too low'
                return (
                  <div
                    key={label}
                    title={`${label} contrast, 4.5 is the minimum`}
                    data-low={ratio < 4.5 || undefined}
                  >
                    <dt>{label}</dt>
                    <dd>
                      {(Math.floor(ratio * 10) / 10).toFixed(1)} {grade}
                    </dd>
                  </div>
                )
              })}
            </dl>
            {codeOf(start) !== code && (
              <button
                type="button"
                className="uc-button"
                aria-pressed={comparing}
                title="See the default theme"
                onClick={() => setComparing(!comparing)}
              >
                Compare
              </button>
            )}
            {!theme && (
              <button
                type="button"
                className="uc-button"
                title="Keep it in this browser"
                onClick={() => {
                  const used = saved.map(({ name }) => Number(/^Yours (\d+)$/.exec(name)?.[1] ?? 0))
                  const name = `Yours ${Math.max(0, ...used) + 1}`
                  setSaved([...saved, { name, code }])
                }}
              >
                Save
              </button>
            )}
            <Segments label="Preview width" options={WIDTHS} value={width} onChange={setWidth} />
          </div>

          {only && (
            <p className="uc-filter">
              {cards.length ? 'Cards with' : 'Component'} <b>{only}</b>
              <button type="button" className="uc-button" onClick={() => setOnly('')}>
                <Glyph name="close" />
                Show all
              </button>
            </p>
          )}

          <DirectionProvider direction={rtl ? 'rtl' : 'ltr'}>
            <IconContext.Provider value={library}>
              <div
                className="uc-preview ui-surface"
                data-ui-create-preview=""
                dir={rtl ? 'rtl' : 'ltr'}
                style={{ maxWidth: width === 'full' ? undefined : width }}
              >
                {page === 'screens' && !only ? (
                  <Screens config={c} data={data} />
                ) : (page === 'components' && !only) || (only && !cards.length) ? (
                  <Components
                    items={
                      only ? data.components.filter(({ name }) => name === only) : data.components
                    }
                    onCopy={(name) =>
                      void copy(
                        componentsCommand(config, [name], fw.id, manager, data),
                        'Command copied',
                      )
                    }
                  />
                ) : (
                  <div className="uc-wall">
                    {cards.map(({ names, label, Card }) => (
                      <section key={label ?? names.join()} className="uc-card">
                        {label ? (
                          <p className="uc-card-name">{label}</p>
                        ) : (
                          <button
                            type="button"
                            className="uc-card-name"
                            title="Copy the add command"
                            onClick={() =>
                              void copy(
                                componentsCommand(config, names, fw.id, manager, data),
                                'Command copied',
                              )
                            }
                          >
                            {names.join(' · ')}
                            <span>Copy command</span>
                          </button>
                        )}
                        <Card />
                      </section>
                    ))}
                  </div>
                )}
              </div>
            </IconContext.Provider>
          </DirectionProvider>
        </main>
      </div>

      <CodeWindow
        open={shown === 'code'}
        onClose={() => setShown(null)}
        config={config}
        data={data}
        fw={fw}
        onFramework={setFramework}
        manager={manager}
        onManager={setManager}
        onPointer={(on) => commit({ pointer: on ? 1 : 0 })}
      />
      <OpenWindow
        open={shown === 'open'}
        onClose={() => setShown(null)}
        onPick={(next) => {
          pick(next)
          setShown(null)
        }}
      />
      <FindWindow
        open={shown === 'find'}
        onClose={() => setShown(null)}
        onPick={show}
        items={data.components}
      />
    </div>
  )
}
