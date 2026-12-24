/**
 * What stands where a part of the page is still on its way: the part's own shape, its keys pressed in
 * and its text as flat lines (`Down`). `Wait` shows it until the part is there, says so in words after
 * three seconds, and when the part does not come leaves dashed keys and one that tries again.
 *
 *   <Wait shape={shapes.slider}>
 *     <LazySlider />
 *   </Wait>
 */
import { ErrorBoundary, useHydrated, useRuntimeHook } from '@hamur/adapter-react'
import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { forgetFailed } from '../lib/later'
import { SLOW, say, wordOf } from '../lib/wait-words'
import { Cap } from './Cap'
import { Down, type Shapes } from './Down'

/** Whether the server wrote this page's first look at a part. */
export function useServed() {
  const hydrated = useHydrated()
  return useState(!hydrated)[0]
}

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

/** The islands of `place` that show nothing yet, but those another `Wait` in it stands for. */
const undrawn = (place: Element) =>
  [...place.querySelectorAll('hamur-island')].filter((island) => {
    if (island.firstElementChild) return false
    let at = island.parentElement
    while (at && !at.querySelector(':scope > [data-place]')) at = at.parentElement
    return at === place
  })

export function Wait({
  shape,
  fluid,
  pending = false,
  failed = false,
  onRetry,
  served = false,
  around = (late) => late,
  quiet = false,
  onGone,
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
  /** Another part says it for this one. */
  quiet?: boolean
  onGone?: () => void
  children: ReactNode
}) {
  const [state, setState] = useState<'late' | 'mounted' | 'here'>(served ? 'here' : 'late')
  const [broken, setBroken] = useState<{ reset?: () => void }>()
  const [tries, setTries] = useState(0)
  const anchor = useRef<HTMLElement>(null)
  const gone = failed || !!broken
  const onHere = useCallback((here: boolean) => {
    setState((now) => (here ? (now === 'here' ? now : 'mounted') : 'late'))
  }, [])
  // An island is on the page before its library has drawn it.
  useLayoutEffect(() => {
    const place = anchor.current?.parentElement
    if (state !== 'mounted') return
    if (!place || !undrawn(place).length) return setState('here')
    const seen = new MutationObserver(() => !undrawn(place).length && setState('here'))
    seen.observe(place, { childList: true, subtree: true })
    return () => seen.disconnect()
  }, [state])
  useRuntimeHook('app:error', (_, { source, island }) => {
    const place = anchor.current?.parentElement
    if (source !== 'island' || !place) return
    if (undrawn(place).some((one) => one.getAttribute('component')?.endsWith(`islands/${island}`)))
      setBroken({})
  })
  useEffect(() => {
    if (gone) onGone?.()
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- once per failure
  }, [gone])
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
      <span hidden data-place="" ref={anchor} />
      {(gone || state !== 'here') &&
        around(
          <Late
            key={tries}
            shape={shape}
            fluid={fluid}
            gone={gone}
            quiet={quiet}
            onRetry={retry}
          />,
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
  shape,
  fluid,
  gone,
  quiet,
  onRetry,
}: {
  shape: Shapes
  fluid?: boolean
  gone: boolean
  quiet: boolean
  onRetry: () => void
}) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW)
    return () => clearTimeout(timer)
  }, [])
  useEffect(() => {
    if (quiet || (!gone && !slow)) return
    say(gone ? 'gone' : 'slow')
    return () => say()
  }, [gone, slow, quiet])
  return (
    <Down shape={shape} fluid={fluid} gone={gone}>
      {!quiet && (gone || slow) && (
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
