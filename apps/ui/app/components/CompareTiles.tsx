/**
 * The five live frames of a Compare page on its wall, their keys, and what their popups put on the
 * page. Each frame is a real island with a controlled `open`: moving together, what the reader does
 * in one sets the `open` of the others, and each says the last event it got, in its framework's
 * syntax, with the reason.
 */
import { useEffect, useRef, useState, type RefObject } from 'react'
import {
  POPUP_ATTRS,
  eventArgs,
  openAttr,
  readPopup,
  tilePlay,
  type CompareData,
  type CompareFw,
  type PopupRead,
} from '../lib/compare'
import type { Fw } from '../lib/data'
import { setPlay } from '../lib/examples'
import { useShortcuts } from '../lib/shortcuts'
import { Cap } from './Cap'
import { Keyboard } from './Keyboard'
import { ScrollBox } from './ScrollBox'
import { Example } from './Stage'
import { useServed, Wait } from './Wait'

/** A frame's change: the event it fired, or the `open` this page set on it to follow another. */
type Cell = { kind: 'event'; reason: string } | { kind: 'prop'; from: string }
/** The last action: the frame the reader used and the frames it changed. */
interface Row {
  key: number
  open: boolean
  reason: string
  from: string
  together: boolean
  at: number
  cells: Partial<Record<Fw, Cell>>
}
/** A frame's last change, which stands under it until the next one or Close all. */
interface Last {
  open: boolean
  cell: Cell
}
/** Events of one action land in one row when they come this close together. */
const ROW_WINDOW = 800

export type Popups = Partial<Record<Fw, PopupRead | null>>

export function useCompare(info: CompareData) {
  const [together, setTogether] = useState(true)
  const [row, setRow] = useState<Row | null>(null)
  const [lasts, setLasts] = useState<Partial<Record<Fw, Last>>>({})
  // The `open` each frame is given (what the page set or the frame reported).
  const [opens, setOpens] = useState<Partial<Record<Fw, boolean>>>({})
  const [pops, setPops] = useState<Popups>({})
  const stages = useRef(new Map<Fw, HTMLElement>())
  // What the islands' handlers read: they are made once per mount.
  const state = useRef({
    together: true,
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
    const commit = () => {
      setRow(s.row && { ...s.row, cells: { ...s.row.cells } })
      setLasts({ ...s.last })
      setOpens({ ...s.open })
    }
    // Each tile's example reads its Root's `open`, its listener and its popup box from its library's play props.
    const set = (f: Fw, open: boolean) => {
      s.open[f] = open
      const fw = info.fws.find((x) => x.id === f)!
      setPlay(f, tilePlay(info, fw, open, stages.current.get(f) ?? null, onOpenChange(fw)))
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
    // The others follow through their `open` prop, after the tile you used has updated.
    const follow = (r: Row, origin: Fw, open: boolean) => {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (!live) return
          const focused = document.activeElement
          for (const f of info.fws) {
            if (f.id === origin || !f.controlled) continue
            if ((s.open[f.id] ?? false) === open) continue
            set(f.id, open)
            if (!r.cells[f.id]) {
              const cell: Cell = { kind: 'prop', from: r.from }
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
        // Moving together, a press or focus in another tile is "outside" this one; the tile you used
        // decides, and this one follows it.
        const at = tileAt(details.event)
        if (s.together && at && at !== 'page' && at !== f.id) return
        const now = performance.now()
        const cell: Cell = { kind: 'event', reason: details.reason }
        set(f.id, open)
        s.last[f.id] = { open, cell }
        const last = s.row
        if (
          last &&
          last.open === open &&
          last.together === s.together &&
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
          together: s.together,
          at: now,
          cells: { [f.id]: cell },
        }
        s.row = r
        commit()
        if (s.together) follow(r, f.id, open)
      }
    s.reset = () => {
      for (const f of info.fws) set(f.id, false)
      s.row = null
      s.last = {}
      commit()
    }

    for (const f of info.fws) set(f.id, false)
    return () => {
      live = false
      unguard()
      for (const f of info.fws) setPlay(f.id, {})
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

  return {
    together,
    moveTogether: (on: boolean) => {
      state.current.together = on
      setTogether(on)
    },
    closeAll: () => state.current.reset(),
    row,
    lasts,
    pops,
    stages,
    // A frame the page sets is as open as its `open`; another, as its rendered popup.
    isOpen: (f: CompareFw) =>
      f.controlled ? !!opens[f.id] : pops[f.id]?.['data-open'] === 'present',
  }
}

/** What stands under a frame: its last event, the `open` this page set, or nothing yet. */
function said(f: CompareFw, last: Last | undefined) {
  if (!f.controlled)
    return {
      name: 'Opens on its own, apart from the others',
      args: '',
    }
  if (!last) return { name: 'No event yet', args: '' }
  return last.cell.kind === 'event'
    ? { name: f.event, args: eventArgs(f, last.open, last.cell.reason) }
    : { name: openAttr(f, last.open), args: ` set by this page, to follow ${last.cell.from}` }
}

const FOCUSABLE = 'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])'

export function CompareTiles({
  info,
  compare,
}: {
  info: CompareData
  compare: ReturnType<typeof useCompare>
}) {
  const { row, lasts, stages, isOpen } = compare
  const served = useServed()
  const tiles = useRef<HTMLDivElement>(null)
  const go = (n: number) => {
    const f = info.fws[n - 1]
    const target = f && stages.current.get(f.id)?.querySelector<HTMLElement>(FOCUSABLE)
    target?.focus()
    return !!target
  }
  useShortcuts(tiles, (key) => /^[1-5]$/.test(key) && go(Number(key)))
  return (
    <>
      <div
        ref={tiles}
        id="live"
        className="cx-tiles"
        role="group"
        aria-label={`${info.label} in ${info.fws.length} frameworks`}
        data-beside={info.beside ? '' : undefined}
        data-ev-row={row ? (row.open ? 'open' : 'close') : undefined}
        data-ev-key={row?.key}
      >
        <p role="status" className="sr evrow-head">
          {row
            ? `${row.open ? 'Open' : 'Close'} · ${row.reason}, from ${row.from}${row.together ? ', all together' : ''}`
            : ''}
        </p>
        {info.fws.map((f, i) => {
          const last = lasts[f.id]
          const { name, args } = said(f, last)
          return (
            <article
              key={f.id}
              className="cx-tile"
              aria-labelledby={`cx-${f.id}`}
              data-cmp-tile={f.id}
            >
              <div>
                <Cap
                  size={34}
                  onClick={() => go(i + 1)}
                  data-key={i + 1}
                  aria-label={`${i + 1}: go to ${f.label}`}
                >
                  {String(i + 1)}
                </Cap>
                <h2 id={`cx-${f.id}`}>{f.label}</h2>
                <span className="sr" data-tile-state={isOpen(f) ? 'open' : 'closed'}>
                  {isOpen(f) ? 'Open' : 'Closed'}
                </span>
              </div>
              <div
                className="cx-stage"
                data-cmp-stage=""
                ref={(el) => {
                  if (el) stages.current.set(f.id, el)
                }}
              >
                <Wait shape={info.shape} served={served}>
                  <div className="cp-mount">
                    <Example page={info.id} file={info.example} library={f.id} />
                  </div>
                </Wait>
              </div>
              <p
                data-ev-cell={f.id}
                data-kind={row?.cells[f.id]?.kind ?? 'none'}
                data-mono={last ? '' : undefined}
                data-cmp-unsynced={f.controlled ? undefined : ''}
              >
                <span data-ev-name="">{name}</span>
                <span data-ev-args="">{args}</span>
              </p>
            </article>
          )
        })}
      </div>
      <Keyboard
        stage={tiles as RefObject<HTMLElement | null>}
        rows={info.keys}
        ids={info.keysOf}
        label={info.label}
        rest="Each frame runs its framework’s own package. The keys go to the frame that has the focus."
        about={`The docs page of ${info.label} says what each key does.`}
      />
    </>
  )
}

/** The attributes of the five open popups, side by side, and whether they agree. */
export function ComparePopups({
  info,
  compare,
}: {
  info: CompareData
  compare: ReturnType<typeof useCompare>
}) {
  const n = info.fws.length
  const open = info.fws.filter(compare.isOpen).length
  const read = info.fws.map((f) => compare.pops[f.id] ?? null)
  const same = (k: (typeof POPUP_ATTRS)[number]) => read.every((r) => r && r[k] === read[0]![k])
  const allOpen = read.every(Boolean) && open === n
  const allSame = allOpen && POPUP_ATTRS.every(same)
  return (
    <>
      <p>
        What each framework puts on the open popup, read from this page. Open a frame to see its
        column fill.
      </p>
      <ScrollBox label="The popup’s attributes">
        <table className="u-tbl cx-tbl">
          <thead>
            <tr>
              <th scope="col">Attribute</th>
              {info.fws.map((f) => (
                <th key={f.id} scope="col">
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
                  const value = read[i]?.[k]
                  return (
                    <td
                      key={f.id}
                      data-pop={f.id}
                      data-attr={k}
                      data-differs={allOpen && !same(k) ? '' : undefined}
                    >
                      {value == null ? (
                        <span className="u-muted">Closed</span>
                      ) : (
                        <code>{value}</code>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollBox>
      <p role="status" className={allSame ? undefined : 'u-note'} data-cmp-match="">
        {open === 0
          ? 'Nothing is open.'
          : allSame
            ? '✓ Same in all five'
            : open === n
              ? `Differs: ${POPUP_ATTRS.filter((k) => !same(k)).join(', ')}`
              : `Open in ${open} of ${n}. They are compared when all five are open.`}
      </p>
      {info.modal && (
        <p className="u-note">
          Each frame sets <code>modal</code> to false, so the five can be open at once. That is why{' '}
          <code>aria-modal</code> reads absent.
        </p>
      )}
    </>
  )
}
