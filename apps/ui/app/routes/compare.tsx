/**
 * `/compare/:component` (07 · Docs redesign boards, `Compare.dc.html`; BN-335): the component live
 * in all five frameworks, in the docs shell. Each tile is a real island with a controlled `open`;
 * with Sync on, what you do in one tile sets the others' `open`, and each tile shows its last
 * event in its framework's syntax with the reason. Then the rendered popup (read from the page),
 * the example in each framework, the measurements (`scripts/ui/reports/`, the frameworks against each other
 * only) and the Root's names per framework. Prerendered for each component with a popup.
 */
import { Button } from '@hamur/ui-react/button'
import { Combobox } from '@hamur/ui-react/combobox'
import { Switch } from '@hamur/ui-react/switch'
import { Tabs } from '@hamur/ui-react/tabs'
import { useEffect, useMemo, useRef, useState } from 'react'
import { data as routeData, useLoaderData, useNavigate } from 'react-router'
import { track } from '../../../ui-showcase/src/api'
import { loadExample } from '../../../ui-showcase/src/example-files'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import { fileOf, frameworks } from '../../../ui-showcase/src/site'
import {
  DocsLayout,
  useFrameworkParam,
  type RailLink,
  type TocItem,
} from '../components/DocsLayout'
import { Icon } from '../components/icons'
import {
  POPUP_ATTRS,
  eventArgs,
  loadCompare,
  mountTile,
  openAttr,
  plainCode,
  readPopup,
  type CompareData,
  type CompareFw,
  type Pick,
  type PopupRead,
  type Tile,
} from '../lib/compare'
import { kib, nf, partTitle, type Fw } from '../lib/data'
import { isWeb } from '../lib/web'
import { highlightThemed } from '../lib/highlight'
import {
  NOT_MEASURED,
  memoryOf,
  sizeOf,
  testsOf,
  timingOf,
  type MetricsInput,
} from '../lib/metrics'
import { runtimeVersion } from '../lib/runtimes'
import { hrefOf } from '../lib/sections'
import { reloadIfStale } from '../lib/stale'
import type { Route } from './+types/compare'
import '../lib/compare-page.css'

export async function loader({ params }: Route.LoaderArgs) {
  const info = await loadCompare(params.component)
  if (!info) throw routeData('No Compare page for this component', { status: 404 })
  return info
}

export const meta = ({ loaderData: info }: Route.MetaArgs) => [
  { title: `Compare ${info?.label ?? ''} · hamur` },
  {
    name: 'description',
    content: `${info?.label ?? 'The component'} live in React, Vue, Svelte, Solid and Angular, side by side.`,
  },
]

/** A tile's change: the event it fired, or the `open` Sync set on it. */
type Cell = { kind: 'event'; reason: string } | { kind: 'prop' }
/** The last action: the tile you used and the cells it changed. */
interface Row {
  key: number
  open: boolean
  reason: string
  from: string
  sync: boolean
  at: number
  cells: Partial<Record<Fw, Cell>>
}
/** A tile's last change, which its footer shows until the next one or Reset. */
interface Last {
  open: boolean
  cell: Cell
}
/** Events of one action land in one row when they come this close together. */
const ROW_WINDOW = 800

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five']
const word = (n: number) => WORDS[n] ?? String(n)
const ms = (v: number) => (v < 10 ? v.toFixed(2) : v.toFixed(1))
const colorOf = (id: string) => frameworks.find((f) => f.id === id)?.color ?? 'var(--fg)'
const compareHref = (id: string, fw: string) => `/compare/${id}?framework=${fw}`

const tocOf = (n: number): TocItem[] => [
  { id: 'live', label: 'Live' },
  { id: 'popup', label: 'The rendered popup' },
  { id: 'code', label: 'The same example' },
  { id: 'metrics', label: 'Measured, per framework' },
  { id: 'naming', label: `Same props, ${word(n)} spellings` },
]
const linksOf = (info: CompareData): RailLink[] => [
  {
    href: `${GITHUB_URL}/tree/main/apps/ui-showcase/src/examples`,
    label: "View the examples' source",
    icon: 'code',
  },
  { href: `${GITHUB_URL}/blob/main/reports/perf.md`, label: 'How we measure', icon: 'chart' },
  {
    href: `${GITHUB_URL}/issues/new?title=${encodeURIComponent(`Compare: ${info.label} differs between frameworks`)}`,
    label: 'Report a difference',
    icon: 'info',
  },
]

const Dot = ({ id }: { id: string }) => (
  <span className="ds-dot cx-dot" style={{ background: colorOf(id) }} aria-hidden="true" />
)

export default function ComparePage() {
  const info = useLoaderData<typeof loader>() as CompareData
  const [fw, setFramework] = useFrameworkParam()
  const shown = isWeb(fw) ? frameworks[0] : fw
  return (
    <DocsLayout
      framework={fw}
      onFrameworkChange={setFramework}
      toc={tocOf(info.fws.length)}
      links={linksOf(info)}
    >
      <Head info={info} fw={fw} />
      <Compare info={info} />
      <CodeSection info={info} fw={shown.id as Fw} setFramework={setFramework} />
      <MetricsSection info={info} fw={shown.id as Fw} />
      <NamingSection info={info} />
      <Pager info={info} fw={fw.id} />
    </DocsLayout>
  )
}

/* The head: eyebrow, title with the picker, the lead and the way back. */

function Head({ info, fw }: { info: CompareData; fw: { id: string } }) {
  return (
    <header className="cx-head">
      <p className="u-row u-eyebrow">
        <span>Compare</span>
        <span aria-hidden="true">·</span>
        <b>{info.group}</b>
      </p>
      <div className="u-row cx-titlerow">
        <h1 className="u-h1">
          {info.label} in {word(info.fws.length)} frameworks
        </h1>
        <ComparePicker info={info} fw={fw.id} />
      </div>
      <p className="u-lead">
        The same example, live in each framework. One core underneath, so they should behave the
        same.
      </p>
      <p className="u-more">
        <a href={hrefOf(fw.id, info.id)} data-action="docs">
          Back to the {info.label} docs
        </a>
      </p>
    </header>
  )
}

/* The picker: the components with a Compare page, by group, on our Combobox. */

interface Group {
  value: string
  items: Pick[]
}
const matches = (p: Pick, query: string) => {
  const q = query.trim().toLowerCase()
  return !q || p.label.toLowerCase().includes(q) || p.group.toLowerCase().includes(q)
}

function ComparePicker({ info, fw }: { info: CompareData; fw: string }) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const items = useMemo<Group[]>(() => {
    const out: Group[] = []
    for (const p of info.picks) {
      const g =
        out.find((x) => x.value === p.group) ?? out[out.push({ value: p.group, items: [] }) - 1]
      g.items.push(p)
    }
    return out
  }, [info.picks])
  const current = info.picks.find((p) => p.id === info.id) ?? null
  return (
    <Combobox.Root<Pick>
      items={items}
      value={current}
      onValueChange={(p) => {
        if (!p || p.id === info.id) return
        track('compare_component', { component: p.id })
        void navigate(compareHref(p.id, fw))
      }}
      onOpenChange={(next) => {
        if (!next) setQuery('')
      }}
      inputValue={query}
      onInputValueChange={(v, details) => {
        if (details.reason === 'input-change' || details.reason === 'input-clear') setQuery(v)
      }}
      filter={matches}
      itemToStringLabel={(p) => p.label}
      itemToStringValue={(p) => p.id}
      isItemEqualToValue={(a, b) => a.id === b.id}
      autoHighlight
    >
      <Combobox.Trigger
        className="u-btn"
        aria-label="Pick a component to compare"
        data-cmp-picker=""
      >
        {info.label}
        <Icon name="chevron" size={12} />
      </Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner className="ds-layer" align="start" sideOffset={6}>
          <Combobox.Popup className="ds-pick cx-pop" aria-label="Components with a Compare page">
            <label className="ds-pick-search">
              <Icon name="search" size={14} />
              <Combobox.Input placeholder="Search components" aria-label="Search components" />
            </label>
            <div className="ds-pick-list">
              <Combobox.Empty className="ds-pick-empty">
                No component named “{query.trim()}”.
              </Combobox.Empty>
              <Combobox.List>
                {(group: Group) => (
                  <Combobox.Group key={group.value} items={group.items} className="ds-pick-group">
                    <Combobox.GroupLabel className="ds-pick-glabel">
                      {group.value}
                    </Combobox.GroupLabel>
                    <Combobox.Collection>
                      {(p: Pick) => (
                        <Combobox.Item
                          key={p.id}
                          value={p}
                          className="ds-pick-item"
                          data-component={p.id}
                        >
                          <span className="ds-grow">{p.label}</span>
                          <Combobox.ItemIndicator className="ds-pick-check">
                            <Icon name="check" size={14} />
                          </Combobox.ItemIndicator>
                        </Combobox.Item>
                      )}
                    </Combobox.Collection>
                  </Combobox.Group>
                )}
              </Combobox.List>
            </div>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}

/* Live and the rendered popup: five islands, and what their popups put on the page. */

/** A tile's footer: its last event in the framework's syntax, the `open` Sync set, or nothing. */
const footOf = (f: CompareFw, last: Last | undefined) =>
  last?.cell.kind === 'event'
    ? { name: f.event, args: eventArgs(f, last.open, last.cell.reason) }
    : last?.cell.kind === 'prop'
      ? { name: openAttr(f, last.open), args: ' · set by Sync' }
      : { name: 'No event yet', args: '' }

function Compare({ info }: { info: CompareData }) {
  const [sync, setSync] = useState(true)
  const [row, setRow] = useState<Row | null>(null)
  const [lasts, setLasts] = useState<Partial<Record<Fw, Last>>>({})
  // The `open` each tile is given (what the page set or the tile reported).
  const [opens, setOpens] = useState<Partial<Record<Fw, boolean>>>({})
  const [ready, setReady] = useState<Partial<Record<Fw, 'ready' | 'error'>>>({})
  const [pops, setPops] = useState<Partial<Record<Fw, PopupRead | null>>>({})
  const stages = useRef(new Map<Fw, HTMLDivElement>())
  const tiles = useRef(new Map<Fw, Tile>())
  // What the islands' handlers read: they are made once per mount.
  const state = useRef({
    sync: true,
    open: {} as Partial<Record<Fw, boolean>>,
    row: null as Row | null,
    last: {} as Partial<Record<Fw, Last>>,
    key: 0,
    reset: () => {},
  })

  // Mount the five, each with its own controlled `open`.
  useEffect(() => {
    const s = state.current
    let live = true
    s.open = {}
    s.row = null
    s.last = {}
    setRow(null)
    setLasts({})
    setOpens({})
    setReady({})
    const commit = () => {
      setRow(s.row && { ...s.row, cells: { ...s.row.cells } })
      setLasts({ ...s.last })
      setOpens({ ...s.open })
    }
    const set = (f: Fw, open: boolean) => {
      s.open[f] = open
      tiles.current.get(f)?.setOpen(open)
    }
    // The tile a node is in (its popup may be portalled), 'page' outside the tiles.
    const tileOf = (node: EventTarget | null | undefined): Fw | 'page' | null => {
      if (!(node instanceof Element)) return null
      const el = node.closest<HTMLElement>('[data-cmp-popup], [data-cmp-tile]')
      return ((el?.dataset.cmpPopup ?? el?.dataset.cmpTile) as Fw | undefined) ?? 'page'
    }
    // Where an open-change came from: the press, or where focus went for a focus-out.
    const tileAt = (event?: Event) =>
      tileOf((event instanceof FocusEvent && event.relatedTarget) || event?.target)
    // Sync: the others follow through their `open` prop, after the tile you used has updated.
    const follow = (r: Row, origin: Fw, open: boolean) => {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (!live) return
          const focused = document.activeElement
          for (const f of info.fws) {
            if (f.id === origin || !f.controlled || !tiles.current.has(f.id)) continue
            if ((s.open[f.id] ?? false) === open) continue
            set(f.id, open)
            if (!r.cells[f.id]) {
              const cell: Cell = { kind: 'prop' }
              r.cells[f.id] = cell
              s.last[f.id] = { open, cell }
            }
          }
          commit()
          if (focused instanceof HTMLElement && tileOf(focused) === origin)
            guardFocus(origin, focused)
        }),
      )
    }
    // A popup that opens (or closes, after its exit animation) may move focus into its own tile.
    // For a moment, focus that lands in another tile goes back to the one you used; a press of
    // your own ends that.
    let unguard = () => {}
    const guardFocus = (origin: Fw, focused: HTMLElement) => {
      unguard()
      const back = (e: FocusEvent) => {
        const at = tileOf(e.target)
        // Where the tile you used puts focus itself (its trigger, once its popup closes) wins.
        if (at === origin && e.target instanceof HTMLElement) focused = e.target
        else if (live && at !== 'page' && at !== null && focused.isConnected)
          focused.focus({ preventScroll: true })
      }
      const timer = setTimeout(() => unguard(), 1000)
      unguard = () => {
        clearTimeout(timer)
        document.removeEventListener('focusin', back, true)
        document.removeEventListener('pointerdown', unguard, true)
        unguard = () => {}
      }
      document.addEventListener('focusin', back, true)
      document.addEventListener('pointerdown', unguard, true)
    }
    const onOpenChange =
      (f: CompareFw) => (open: boolean, details: { reason: string; event?: Event }) => {
        if (!live) return
        // With Sync on, a press or focus in another tile is "outside" this one; the tile you used
        // decides, and this one follows it.
        const at = tileAt(details.event)
        if (s.sync && at && at !== 'page' && at !== f.id) return
        const now = performance.now()
        const cell: Cell = { kind: 'event', reason: details.reason }
        set(f.id, open)
        s.last[f.id] = { open, cell }
        const last = s.row
        if (
          last &&
          last.open === open &&
          last.sync === s.sync &&
          now - last.at < ROW_WINDOW &&
          last.cells[f.id]?.kind !== 'event'
        ) {
          last.cells[f.id] = cell
          commit()
          return
        }
        const r: Row = {
          key: ++s.key,
          open,
          reason: details.reason,
          from: f.label,
          sync: s.sync,
          at: now,
          cells: { [f.id]: cell },
        }
        s.row = r
        commit()
        if (s.sync) follow(r, f.id, open)
      }
    s.reset = () => {
      for (const f of info.fws) set(f.id, false)
      s.row = null
      s.last = {}
      commit()
    }

    const file = fileOf(info)
    for (const f of info.fws) {
      const framework = frameworks.find((x) => x.id === f.id)!
      const stage = stages.current.get(f.id)!
      void (async () => {
        const Example = await loadExample(framework, file)
        if (!live) return
        // A new element per mount: an island being removed never shares it with the next one.
        const host = document.createElement('div')
        host.className = 'host cx-host'
        stage.querySelector('[data-host]')!.replaceChildren(host)
        const tile = await mountTile({
          info,
          fw: f,
          framework,
          Example,
          host,
          container: stage,
          onOpenChange: onOpenChange(f),
        })
        if (!live) return tile.cleanup()
        tiles.current.set(f.id, tile)
        setReady((r) => ({ ...r, [f.id]: 'ready' }))
      })().catch((error) => {
        if (reloadIfStale(error)) return
        console.error(error)
        if (live) setReady((r) => ({ ...r, [f.id]: 'error' }))
      })
    }
    return () => {
      live = false
      unguard()
      for (const tile of tiles.current.values()) tile.cleanup()
      tiles.current.clear()
    }
  }, [info])

  // The popups, read from the page whenever one changes.
  useEffect(() => {
    let frame = 0
    let last = ''
    const read = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const next = Object.fromEntries(info.fws.map((f) => [f.id, readPopup(f.id)]))
        const json = JSON.stringify(next)
        if (json !== last) {
          last = json
          setPops(next)
        }
      })
    }
    const observer = new MutationObserver(read)
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: [...POPUP_ATTRS, 'data-closed', 'data-cmp-popup'],
    })
    read()
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [info])

  const toggleSync = (on: boolean) => {
    state.current.sync = on
    setSync(on)
    track('compare_sync', { on: String(on) })
  }

  // A synced tile is as open as its `open`; another, as its rendered popup.
  const isOpen = (f: CompareFw) =>
    f.controlled ? !!opens[f.id] : pops[f.id]?.['data-open'] === 'present'
  const n = info.fws.length
  const openCount = info.fws.filter(isOpen).length
  const read = info.fws.map((f) => pops[f.id] ?? null)
  const same = (k: (typeof POPUP_ATTRS)[number]) => read.every((r) => r && r[k] === read[0]![k])
  const allOpen = read.every(Boolean) && openCount === n
  const allSame = allOpen && POPUP_ATTRS.every(same)
  const matchText =
    openCount === 0
      ? 'Nothing open. Open a tile to fill its column.'
      : allSame
        ? `✓ Same in all ${word(n)}`
        : openCount === n
          ? `Differs: ${POPUP_ATTRS.filter((k) => !same(k)).join(', ')}`
          : `Open in ${openCount} of ${n}. The columns are compared when all ${word(n)} are open.`

  return (
    <>
      <section id="live" aria-labelledby="cx-live-h" className="u-card">
        <div className="u-row cx-bar">
          <h2 id="cx-live-h" className="cx-bar-title">
            Live
          </h2>
          <span className="ds-grow" />
          <label className="u-row cx-sync">
            <Switch.Root
              className="cx-switch"
              checked={sync}
              onCheckedChange={toggleSync}
              aria-labelledby="cx-sync-label"
              data-cmp-sync=""
            >
              <Switch.Thumb className="cx-thumb" />
            </Switch.Root>
            <span id="cx-sync-label">Sync</span>
          </label>
          <Button
            className="u-btn"
            data-variant="ghost"
            onClick={() => state.current.reset()}
            data-cmp-reset=""
          >
            Reset
          </Button>
        </div>
        <div
          className="cx-tiles"
          data-ev-row={row ? (row.open ? 'open' : 'close') : undefined}
          data-ev-key={row?.key}
        >
          <p role="status" className="sr evrow-head">
            {row
              ? `${row.open ? 'Open' : 'Close'} · ${row.reason}, from ${row.from}, Sync ${row.sync ? 'on' : 'off'}`
              : ''}
          </p>
          {info.fws.map((f) => {
            const open = isOpen(f)
            const foot = footOf(f, lasts[f.id])
            return (
              <article
                key={f.id}
                className="cx-tile"
                aria-labelledby={`cx-${f.id}`}
                data-cmp-tile={f.id}
              >
                <div className="u-row cx-th">
                  <Dot id={f.id} />
                  <h3 id={`cx-${f.id}`}>{f.label}</h3>
                  <span className="sr" data-tile-state={open ? 'open' : 'closed'}>
                    {ready[f.id] === 'error'
                      ? 'Failed'
                      : ready[f.id]
                        ? open
                          ? 'Open'
                          : 'Closed'
                        : 'Loading'}
                  </span>
                  <span className="u-meta cx-ver">{runtimeVersion[f.id]}</span>
                </div>
                <div
                  className="u-stage cx-stage"
                  data-cmp-stage=""
                  ref={(el) => {
                    if (el) stages.current.set(f.id, el)
                  }}
                >
                  <div data-host="" className="u-row cx-hostbox" />
                  {!ready[f.id] && (
                    <p className="u-row cx-loading" role="status">
                      Loading {f.label}…
                    </p>
                  )}
                  {ready[f.id] === 'error' && (
                    <p role="alert" className="u-row cx-loading">
                      The {f.label} example did not render.
                    </p>
                  )}
                </div>
                {!f.controlled && (
                  <p className="cx-tilenote" data-cmp-unsynced="">
                    Not synced: this example has no play marks yet, so the page cannot set its{' '}
                    <code>open</code>.
                  </p>
                )}
                <p
                  className="cx-event"
                  data-ev-cell={f.id}
                  data-kind={row?.cells[f.id]?.kind ?? 'none'}
                  data-empty={lasts[f.id] ? undefined : ''}
                >
                  <span data-ev-name="">{foot.name}</span>
                  <span data-ev-args="">{foot.args}</span>
                </p>
              </article>
            )
          })}
        </div>
      </section>

      <section aria-labelledby="popup">
        <h2 id="popup" className="u-h2">
          The rendered popup
        </h2>
        <p className="u-p">
          The attributes each framework puts on the open popup, read from the page.
        </p>
        <div className="u-box u-scroll">
          <table className="u-tbl">
            <thead>
              <tr>
                <th scope="col">Attribute</th>
                {info.fws.map((f) => (
                  <th key={f.id} scope="col">
                    <Dot id={f.id} />
                    {f.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {POPUP_ATTRS.map((k) => (
                <tr key={k}>
                  <th scope="row">
                    <code>{k}</code>
                  </th>
                  {info.fws.map((f, i) => {
                    const v = read[i]?.[k]
                    return (
                      <td
                        key={f.id}
                        data-pop={f.id}
                        data-attr={k}
                        className={allOpen && !same(k) ? 'cx-differs' : undefined}
                      >
                        {v == null ? (
                          <span className="cx-none">Closed</span>
                        ) : (
                          <code className="cx-val">{v}</code>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={`u-note${allSame ? ' cx-ok' : ''}`} role="status" data-cmp-match="">
          {matchText}
        </p>
        {info.modal && (
          <p className="u-note">
            Each tile sets <code>modal</code> to false, so {word(n)} popups can be open at once;
            that is why <code>aria-modal</code> reads absent.
          </p>
        )}
      </section>
    </>
  )
}

/* The same example, in each framework: framework tabs, the file name, Copy and the code. */

function CodeSection({
  info,
  fw,
  setFramework,
}: {
  info: CompareData
  fw: Fw
  setFramework: (id: string) => void
}) {
  const [html, setHtml] = useState<Partial<Record<Fw, string>>>({})
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    let live = true
    setHtml({})
    for (const f of info.fws)
      void highlightThemed(f.code, f.lang).then((h) => {
        if (live) setHtml((x) => ({ ...x, [f.id]: h }))
      })
    return () => {
      live = false
    }
  }, [info])
  const cur = info.fws.find((f) => f.id === fw) ?? info.fws[0]
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(cur.code)
      setCopied(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 1500)
    } catch {
      // Blocked by the browser: the code stays on the page to select.
    }
  }

  return (
    <section aria-labelledby="code">
      <h2 id="code" className="u-h2">
        The same example, in each framework
      </h2>
      <p className="u-p">Each tile above runs this file.</p>
      <Tabs.Root
        value={cur.id}
        onValueChange={(v) => v !== cur.id && setFramework(String(v))}
        className="u-card"
      >
        <div className="u-row cx-codebar">
          <Tabs.List className="u-tabs" aria-label="Framework">
            {info.fws.map((f) => (
              <Tabs.Tab key={f.id} value={f.id} className="u-row u-tab">
                <Dot id={f.id} />
                {f.label}
              </Tabs.Tab>
            ))}
            <Tabs.Indicator className="u-tabs-indicator" />
          </Tabs.List>
          <span className="cx-file">{cur.file}</span>
          <Button className="u-btn" data-variant="ghost" onClick={() => void copy()}>
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </div>
        {info.fws.map((f) => (
          <Tabs.Panel
            key={f.id}
            value={f.id}
            className="u-code"
            data-cmp-source={f.id}
            aria-label={`${f.label} code, ${f.file}`}
            dangerouslySetInnerHTML={{ __html: html[f.id] ?? plainCode(f.code) }}
          />
        ))}
      </Tabs.Root>
    </section>
  )
}

/* Measured, per framework: every value from `scripts/ui/reports/`, the frameworks against each other only. */

function MetricsSection({ info, fw }: { info: CompareData; fw: Fw }) {
  const input: MetricsInput = { ...info.metrics, fw }
  const time = (f: Fw, m: 'open' | 'close') => timingOf(input, f, m)?.median ?? null
  const columns: [string, (f: Fw) => number | null, (v: number) => string][] = [
    ['Tests', (f) => testsOf(input, f)?.passed ?? null, nf],
    ['Size', (f) => sizeOf(input, f, 'gzip'), (v) => `${kib(v)} KiB`],
    ['Open', (f) => time(f, 'open'), (v) => `${ms(v)} ms`],
    ['Close', (f) => time(f, 'close'), (v) => `${ms(v)} ms`],
    ['Memory', (f) => memoryOf(input, f)?.heap ?? null, (v) => `${v.toFixed(2)} MiB`],
  ]
  const perf = input.perf
  const runs = info.fws.map((f) => timingOf(input, f.id, 'open')?.n).find((v) => v != null)
  return (
    <section aria-labelledby="metrics">
      <h2 id="metrics" className="u-h2">
        Measured, per framework
      </h2>
      <p className="u-p">
        The frameworks against each other only, on the same machine and the same example.
      </p>
      <div className="u-box u-scroll">
        <table className="u-tbl">
          <thead>
            <tr>
              <th scope="col">Framework</th>
              {columns.map(([label]) => (
                <th key={label} scope="col">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {info.fws.map((f) => (
              <tr key={f.id} data-current={f.id === fw || undefined} data-metric-row={f.id}>
                <th scope="row">
                  <Dot id={f.id} />
                  {f.label}
                </th>
                {columns.map(([label, get, show]) => {
                  const v = get(f.id)
                  return (
                    <td key={label} data-metric={label.toLowerCase()} data-value={v ?? ''}>
                      {v == null ? (
                        <>
                          <code className="cx-none" aria-hidden="true">
                            [N]
                          </code>
                          <span className="sr">{NOT_MEASURED}</span>
                        </>
                      ) : (
                        <code>{show(v)}</code>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="u-note">
        Size is the gzip of the component's entry with core and dom. Open, Close and Memory are
        medians in Chromium {perf.runtime.chromium.split('.')[0]}
        {input.perfMachine ? ` on ${input.perfMachine}` : ''}
        {runs ? `, ${nf(runs)} runs per framework` : ''}; Memory is what one open and close leaves
        on the heap. Tests are {info.label}'s passing tests in each framework's suites.{' '}
        <code>[N]</code> is a value not measured yet.
      </p>
    </section>
  )
}

/* Same props, five spellings: the Root's names from the data. */

function NamingSection({ info }: { info: CompareData }) {
  const root = partTitle(info.component, 'Root', 'react')
  return (
    <section aria-labelledby="naming">
      <h2 id="naming" className="u-h2">
        Same props, {word(info.fws.length)} spellings
      </h2>
      <p className="u-p">
        The <code>{root}</code> names in each framework's own syntax.
      </p>
      <div className="u-box u-scroll">
        <table className="u-tbl">
          <thead>
            <tr>
              <th scope="col">Prop</th>
              {info.fws.map((f) => (
                <th key={f.id} scope="col">
                  <Dot id={f.id} />
                  {f.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {info.names.map((r) => (
              <tr key={r.name} data-name={r.name}>
                <th scope="row" className="cx-prop">
                  {r.name}
                  {r.kind === 'event' && <span className="cx-kind">event</span>}
                </th>
                {info.fws.map((f) => {
                  const v = r.names[f.id]
                  return (
                    <td key={f.id}>
                      {v == null ? (
                        <span className="cx-none" title={`Not in ${f.label}`}>
                          —
                        </span>
                      ) : (
                        <code className="cx-nowrap">{v}</code>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/* Previous and next among the Compare pages, A to Z by label (07, Footer). */

function Pager({ info, fw }: { info: CompareData; fw: string }) {
  const sorted = info.picks.toSorted((a, b) => a.label.localeCompare(b.label, 'en'))
  const i = sorted.findIndex((p) => p.id === info.id)
  const prev = i > 0 ? sorted[i - 1] : null
  const next = i >= 0 && i < sorted.length - 1 ? sorted[i + 1] : null
  if (!prev && !next) return null
  return (
    <nav aria-label="Pagination" className="u-pager">
      {prev ? (
        <a href={compareHref(prev.id, fw)} rel="prev">
          <span>Previous</span>
          Compare {prev.label}
        </a>
      ) : (
        <span />
      )}
      {next && (
        <a href={compareHref(next.id, fw)} rel="next">
          <span>Next</span>
          Compare {next.label}
        </a>
      )}
    </nav>
  )
}
