/**
 * `/ui/create`'s builder: the keys on the wall, the choices beside the theme on live components, and
 * the commands that add it. The theme is one `<style>` (`liveCss`) that goes with the page, and the
 * site's own light and dark are the preview's.
 */
import { DirectionProvider } from '@hamur/ui-react/direction-provider'
import { Popover } from '@hamur/ui-react/popover'
import { Switch } from '@hamur/ui-react/switch'
import { useRouter } from '@hamur/adapter-react'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { FrameworkInfo } from '../../../ui-showcase/src/shared'
import { Cap } from '../components/Cap'
import { Case } from '../components/parts'
import { useCopyText } from '../components/Toasts'
import { useShortcutsOn } from '../lib/shortcuts'
import { useTheme } from '../lib/theme'
import {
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
import { CardWall, Components } from './Components'
import { IconContext, usePreviewIcons } from './icons'
import { GROUPS, Look, OPTIONS, TITLES, ThemeLook, type Row } from './options'
import { Screens } from './Screens'
import { OpenCode, Segments, TakeIt } from './take'

const PATHS = {
  shuffle: 'M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5',
  locked: 'M7 11V7a5 5 0 0 1 10 0v4M5 11h14v10H5z',
  unlocked: 'M7 11V7a5 5 0 0 1 9.9-1M5 11h14v10H5z',
  chevron: 'M7 10l5 5 5-5',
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
          {look}
          <span className="uc-pick-value">
            <span>{value}</span>
            <Glyph name="chevron" />
          </span>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner
            className="uc-popper"
            side="right"
            align="start"
            sideOffset={48}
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
  ['Muted text', 'muted-foreground', 'card'],
  ['Button text', 'primary-foreground', 'primary'],
]
const WIDTHS = [
  ['full', 'Full'],
  ['768px', 'Tablet'],
  ['390px', 'Phone'],
] as const
const PAGES = [
  ['app', 'App'],
  ['screens', 'Screens'],
  ['parts', 'Parts'],
  ['components', 'Components'],
] as const
type Page = (typeof PAGES)[number][0]

/** The builder's keys: the legend, what it does, its width and what `aria-keyshortcuts` calls it. */
const KEYS = [
  ['r', 'R', 'Shuffle', 1, 'R'],
  ['d', 'D', 'Dark', 1, 'D'],
  ['o', 'O', 'Presets', 1, 'O'],
  ['f', 'F', 'Find', 1, 'F'],
  ['undo', '⌘Z', 'Undo', 1.5, 'Meta+Z Control+Z'],
  ['redo', '⇧⌘Z', 'Redo', 1.9, 'Shift+Meta+Z Shift+Control+Z'],
  ['reset', '⇧R', 'Start over', 1.5, 'Shift+R'],
] as const
type Act = (typeof KEYS)[number][0]

export function Creator({
  data,
  fw,
  setFramework,
}: {
  data: CreateData
  fw: FrameworkInfo
  setFramework: (id: string) => void
}) {
  const { config, code, canUndo, canRedo, commit, undo, redo } = useConfig()
  const [trying, setTrying] = useState<Partial<Config>>({})
  const [comparing, setComparing] = useState(false)
  const [open, setOpen] = useState<Row | 'preset' | null>(null)
  const [locks, setLocks] = useState<Partial<Record<Choice, boolean>>>({})
  const [saved, setSaved] = useSaved()
  const [page, setPage] = useState<Page>('app')
  const [rtl, setRtl] = useState(false)
  const [width, setWidth] = useState<string>('full')
  const [manager, setManager] = useState(3)
  const [tint, setTint] = useState<string | null>(null)
  const [mode, toggleMode] = useTheme()
  const [keysOn] = useShortcutsOn()
  const board = useRef<HTMLDivElement>(null)
  const finder = useRef<HTMLInputElement>(null)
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
  const find = () => {
    setPage('components')
    // The field is there once the page of components is.
    requestAnimationFrame(() => finder.current?.focus())
  }
  const acts: Record<Act, () => void> = {
    r: () => shuffle(),
    d: toggleMode,
    o: () => openRow('preset', true),
    f: find,
    undo: () => step(undo),
    redo: () => step(redo),
    reset,
  }

  const keys = useRef<(event: globalThis.KeyboardEvent) => void>(() => {})
  keys.current = (event) => {
    if (event.defaultPrevented || event.altKey) return
    const at = event.target as HTMLElement
    if (at.closest('input, textarea, select, [contenteditable], [role="menu"], [role="listbox"]'))
      return
    if (document.querySelector('[role="dialog"][aria-modal="true"]')) return
    const command = event.metaKey || event.ctrlKey
    const key = event.key.toLowerCase()
    const act: Act | undefined =
      command && key === 'z'
        ? event.shiftKey
          ? 'redo'
          : 'undo'
        : command || !keysOn
          ? undefined
          : key === 'r'
            ? event.shiftKey
              ? 'reset'
              : 'r'
            : (['d', 'o', 'f'] as const).find((one) => one === key)
    if (!act) return
    event.preventDefault()
    const drawn = board.current?.querySelector(`[data-act="${act}"] .u-cap`)
    drawn?.setAttribute('data-down', '')
    setTimeout(() => drawn?.removeAttribute('data-down'), 150)
    acts[act]()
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
  const start = codeOf({ ...START, pointer: config.pointer })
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
  const cards = CARDS.filter((card) => card.page === page)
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
      <OpenCode onPick={pick} />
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

  const copyCommand = (names: string[]) =>
    void copy(componentsCommand(config, names, fw.id, manager, data), 'Command copied')

  return (
    <div className="uc" data-ui-create={code}>
      <style data-ui-create-live="">{css}</style>
      <header className="u-wall uc-make">
        <div className="uc-top">
          <h1>Make a theme</h1>
          <Case join ref={board} className="uc-keys" role="group" aria-label="Shortcuts">
            {KEYS.map(([act, legend, text, size, shortcut]) => {
              const off = (act === 'undo' && !canUndo) || (act === 'redo' && !canRedo)
              return (
                <button
                  key={act}
                  type="button"
                  data-act={act}
                  aria-keyshortcuts={shortcut}
                  aria-pressed={act === 'd' ? mode === 'dark' : undefined}
                  disabled={off}
                  onClick={acts[act]}
                >
                  <Cap aria-hidden="true" size={42} width={size} off={off}>
                    {legend}
                  </Cap>
                  {text}
                </button>
              )
            })}
          </Case>
        </div>
        <div className="uc-frame">
          <section className="uc-side" aria-label="Choices">
            {presetRow}
            {!theme && (
              <button
                type="button"
                className="uc-keep"
                onClick={() => {
                  const used = saved.map(({ name }) => Number(/^Yours (\d+)$/.exec(name)?.[1] ?? 0))
                  const name = `Yours ${Math.max(0, ...used) + 1}`
                  setSaved([...saved, { name, code }])
                }}
              >
                Keep it in this browser
              </button>
            )}
            {GROUPS.map(({ title, tip, rows }) => (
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
                {rows.map(([key, label]) => row(key, label))}
                {title === 'Color' && (
                  <div className="uc-brand">
                    <label htmlFor="uc-brand">Brand</label>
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
                    <p id="uc-brand-note" className="uc-note" data-bad={badTint || undefined}>
                      {brandNote}
                    </p>
                  </div>
                )}
              </div>
            ))}
            <label className="uc-switch">
              <span>Hand cursor on buttons</span>
              <Switch.Root
                checked={config.pointer === 1}
                onCheckedChange={(on) => commit({ pointer: on ? 1 : 0 })}
              >
                <Switch.Thumb />
              </Switch.Root>
            </label>
          </section>

          <div className="uc-stage">
            <div className="uc-bar">
              <Segments label="Preview" options={PAGES} value={page} onChange={setPage} />
              <Segments label="Preview width" options={WIDTHS} value={width} onChange={setWidth} />
              <button
                type="button"
                className="uc-button"
                aria-pressed={rtl}
                onClick={() => setRtl(!rtl)}
              >
                Right to left
              </button>
              <button
                type="button"
                className="uc-button"
                aria-pressed={comparing}
                title="See the default theme"
                disabled={start === code}
                onClick={() => setComparing(!comparing)}
              >
                Compare
              </button>
            </div>
            <DirectionProvider direction={rtl ? 'rtl' : 'ltr'}>
              <IconContext.Provider value={library}>
                <div className="uc-view">
                  <div
                    className="uc-preview ui-surface"
                    data-ui-create-preview=""
                    data-page={page}
                    dir={rtl ? 'rtl' : 'ltr'}
                    style={{ maxWidth: width === 'full' ? undefined : width }}
                  >
                    {page === 'screens' ? (
                      <Screens config={c} data={data} />
                    ) : page === 'components' ? (
                      <Components items={data.components} finder={finder} onCopy={copyCommand} />
                    ) : (
                      <CardWall cards={cards} onCopy={copyCommand} />
                    )}
                  </div>
                </div>
              </IconContext.Provider>
            </DirectionProvider>
            <dl className="uc-contrast" aria-label="Contrast">
              {CHECKS.map(([label, text, ground]) => {
                const ratio = contrast(colors[text], colors[ground])
                const grade = ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : 'too low'
                return (
                  <div key={label} data-low={ratio < 4.5 || undefined}>
                    <dt>{label}</dt>
                    <dd>
                      {(Math.floor(ratio * 10) / 10).toFixed(1)} to 1, {grade}
                    </dd>
                  </div>
                )
              })}
            </dl>
          </div>
        </div>
      </header>
      <TakeIt
        config={config}
        data={data}
        fw={fw}
        onFramework={setFramework}
        manager={manager}
        onManager={setManager}
      />
    </div>
  )
}
