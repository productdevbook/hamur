/**
 * What stands where a part of the page is still on its way: the part's own shape, its keys pressed in
 * and its text as flat lines (`Down`). `Wait` shows it until the part is there, says so in words after
 * three seconds, and when the part does not come leaves dashed keys and one that tries again.
 *
 *   <Wait shape={shapes.slider}>
 *     <LazySlider />
 *   </Wait>
 */
import { ErrorBoundary, useRuntimeHook } from '@hamur/adapter-react'
import {
  Suspense,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react'
import { forgetFailed } from '../lib/later'
import { fitting, readShape } from '../lib/shape'
import { SLOW, say, wordOf } from '../lib/wait-words'
import { Cap } from './Cap'
import '../lib/wait.css'

/** A part's shape, or its shapes widest first, of which the one that fits shows. */
type Shapes = string | readonly string[]

export function Down({
  ref,
  shape,
  fluid,
  gone,
  children,
}: {
  shape: Shapes
  /** Takes the width there is, for a part that does so too. */
  fluid?: boolean
  /** The part did not come. */
  gone?: boolean
  /** What is said over it. */
  children?: ReactNode
  ref?: Ref<HTMLElement>
}) {
  const box = useRef<HTMLSpanElement>(null)
  useImperativeHandle(ref, () => box.current!)
  const list = typeof shape === 'string' ? [shape] : shape
  const [room, setRoom] = useState<number>()
  useLayoutEffect(() => {
    if (list.length < 2) return
    const parent = box.current!.parentElement!
    const { paddingLeft, paddingRight } = getComputedStyle(parent)
    setRoom(parent.clientWidth - Number.parseFloat(paddingLeft) - Number.parseFloat(paddingRight))
  }, [list.length])
  // The server does not know the window: it writes both, and the stylesheet shows one.
  const shown = room === undefined ? list.map(readShape) : [readShape(fitting(list, room))]
  return shown.map(({ width, height, parts }, i) => (
    <span
      key={i}
      ref={i ? undefined : box}
      className="down"
      data-for={shown.length > 1 ? (i ? 'narrow' : 'wide') : undefined}
      data-gone={gone ? '' : undefined}
      aria-busy={!gone}
      style={{ width: fluid ? '100%' : width, height }}
    >
      {parts.map(({ kind, cells, ...at }, n) => (
        <i
          key={n}
          className={kind}
          style={
            {
              ...at,
              ...(fluid && { left: share(at.left, width) }),
              ...(fluid && kind === 'rail' && { width: share(at.width, width) }),
              ...(cells && { '--columns': cells.columns, '--gap': `${cells.gap}px` }),
            } as CSSProperties
          }
        >
          {cells && Array.from({ length: cells.count }, (_, cell) => <i key={cell} />)}
        </i>
      ))}
      {children}
    </span>
  ))
}

const share = (part: number, whole: number) => `${Math.round((part / whole) * 1000) / 10}%`

/** Tells `Wait` once React has put the part on the page, and when it takes it away again. */
function Here({ onHere }: { onHere: (here: boolean) => void }) {
  useLayoutEffect(() => {
    onHere(true)
    return () => onHere(false)
  }, [onHere])
  return null
}

function Broken({ reset, onBroken }: { reset: () => void; onBroken: (reset: () => void) => void }) {
  // oxlint-disable-next-line react-hooks/exhaustive-deps -- once per failure
  useLayoutEffect(() => onBroken(reset), [])
  return null
}

const undrawn = (place: Element) =>
  [...place.querySelectorAll('hamur-island')].filter((island) => !island.firstElementChild)

export function Wait({
  shape,
  fluid,
  pending = false,
  failed = false,
  onRetry,
  served = false,
  around = (late) => late,
  children,
}: {
  shape: Shapes
  fluid?: boolean
  /** Something else than `children`'s own code is on its way: they wait for it. */
  pending?: boolean
  failed?: boolean
  onRetry?: () => void
  /** The server wrote the part: it stands there from the start. */
  served?: boolean
  /** What stands around the shape until the part brings its own. */
  around?: (late: ReactNode) => ReactNode
  children: ReactNode
}) {
  const [state, setState] = useState<'late' | 'mounted' | 'here'>(served ? 'here' : 'late')
  const [broken, setBroken] = useState<{ reset?: () => void }>()
  const [tries, setTries] = useState(0)
  const late = useRef<HTMLElement>(null)
  const gone = failed || !!broken
  const onHere = useCallback((here: boolean) => {
    setState((now) => (here ? (now === 'here' ? now : 'mounted') : 'late'))
  }, [])
  // An island is on the page before its library has drawn it.
  useLayoutEffect(() => {
    const place = late.current?.parentElement
    if (state !== 'mounted') return
    if (!place || !undrawn(place).length) return setState('here')
    const seen = new MutationObserver(() => !undrawn(place).length && setState('here'))
    seen.observe(place, { childList: true, subtree: true })
    return () => seen.disconnect()
  }, [state])
  useRuntimeHook('app:error', (_, { source, island }) => {
    const place = late.current?.parentElement
    if (source !== 'island' || !place) return
    if (undrawn(place).some((one) => one.getAttribute('component')?.endsWith(`islands/${island}`)))
      setBroken({})
  })
  const retry = () => {
    forgetFailed()
    onRetry?.()
    broken?.reset?.()
    setBroken(undefined)
    setState('late')
    setTries((n) => n + 1)
  }
  return (
    <>
      {(gone || state !== 'here') &&
        around(
          <Late key={tries} ref={late} shape={shape} fluid={fluid} gone={gone} onRetry={retry} />,
        )}
      {!pending && !failed && !(broken && !broken.reset) && (
        <ErrorBoundary
          fallback={({ reset }) => (
            <Broken reset={reset} onBroken={(run) => setBroken({ reset: run })} />
          )}
        >
          <Suspense>
            <Here onHere={onHere} />
            {children}
          </Suspense>
        </ErrorBoundary>
      )}
    </>
  )
}

function Late({
  ref,
  shape,
  fluid,
  gone,
  onRetry,
}: {
  shape: Shapes
  fluid?: boolean
  gone: boolean
  onRetry: () => void
  ref: Ref<HTMLElement>
}) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW)
    return () => clearTimeout(timer)
  }, [])
  useEffect(() => {
    if (!gone && !slow) return
    say(gone ? 'gone' : 'slow')
    return () => say()
  }, [gone, slow])
  return (
    <Down ref={ref} shape={shape} fluid={fluid} gone={gone}>
      {(gone || slow) && (
        <Said word={gone ? 'gone' : 'slow'} silent={!slow} onRetry={gone ? onRetry : undefined} />
      )}
    </Down>
  )
}

/** What is said over a part, and the key that asks for it again. */
export function Said({
  word,
  silent,
  onRetry,
}: {
  word: 'gone' | 'slow'
  /** Only the key shows. */
  silent?: boolean
  onRetry?: () => void
}) {
  return (
    <span className="down-say">
      {!silent && <span aria-hidden="true">{wordOf(word)}</span>}
      {onRetry && (
        <Cap
          size={40}
          lit
          onClick={(e) => {
            e.currentTarget.closest<HTMLElement>('main')?.focus({ preventScroll: true })
            onRetry()
          }}
        >
          {wordOf('again')}
        </Cap>
      )}
    </span>
  )
}
