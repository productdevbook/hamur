/**
 * An example of the five libraries on the server and in the browser: React's as a component of
 * the page, the others as islands (`../ui-examples`).
 */
import { useHydrated } from '@hamur/adapter-react'
import {
  memo,
  Suspense,
  startTransition,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react'
import { exampleOf, onPlay, type Library } from '../lib/examples'
import { SLOW, say } from '../lib/wait-words'
import { webExampleOf } from '../lib/web'
import { Said } from './Wait'

/** An example waiting for its island to draw: laid out where it will show, not seen. */
const WAITING = {
  position: 'absolute',
  insetInline: 0,
  top: 0,
  visibility: 'hidden',
  pointerEvents: 'none',
} as const

/** When a stage's examples may hydrate: at once, or once `release` ran. */
interface Gate {
  promise: Promise<void>
  release?: () => void
}

const OPEN: Gate = { promise: Object.assign(Promise.resolve(), { status: 'fulfilled' }) }

function closed(): Gate {
  let release!: () => void
  const promise = new Promise<void>((resolve) => (release = resolve))
  return { promise, release }
}

/** Resolves when `element` comes within `margin` of the window. */
function whenNear(element: Element, margin: string, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer.disconnect()
        resolve()
      },
      { rootMargin: margin },
    )
    observer.observe(element)
    signal.addEventListener('abort', () => observer.disconnect())
  })
}

/**
 * The example `file` in `library`, the one the page shows. The server renders the page's first
 * library only (React: the address's `?framework=` is read once the page has hydrated); choosing
 * another tab renders that library's example once it has loaded, and an island hydrates when it
 * shows (`on="visible"`). The previous example stays until the new one has drawn, so the stage is
 * never empty. The server's example hydrates when the stage comes near the window, or when another
 * library is chosen, so the examples below the fold cost nothing at load. React drops the server's
 * HTML of a boundary that receives new children before it hydrates, and so does one under a context
 * provider whose value changed (the framework tab's): the memo keeps a re-render of the page from
 * reaching it, and the server's HTML stays in view until the example it was dropped for has loaded.
 */
export const Stage = memo(function Stage({
  page,
  file,
  library,
  className,
}: {
  page: string
  file: string
  library: string
  className: string
}) {
  const [shown, setShown] = useState(library)
  const [hydrated, setHydrated] = useState(false)
  const rendered = useHydrated()
  const [gate] = useState(() => (typeof window === 'undefined' || rendered ? OPEN : closed()))
  const [settled, setSettled] = useState(shown)
  // An example made in the browser has no HTML to keep: what stands around it waits for it.
  const [made] = useState(rendered)
  const slow = useHeld(hydrated && settled !== library)
  useEffect(() => {
    if (hydrated && library !== shown) startTransition(() => setShown(library))
  }, [hydrated, library, shown])
  const mount = useRef<HTMLDivElement>(null)
  const server = useRef('')
  useLayoutEffect(() => {
    server.current = mount.current?.innerHTML ?? ''
  }, [])
  useEffect(() => {
    const element = mount.current
    if (!gate.release || !element) return
    if (library !== shown) return gate.release()
    const controller = new AbortController()
    void whenNear(element, '200px', controller.signal).then(gate.release)
    return () => controller.abort()
  }, [gate, library, shown])
  const waiting = settled !== shown
  useEffect(() => {
    const element = mount.current
    if (!waiting || !element) return
    const drawn = () =>
      [...element.querySelectorAll(`:scope > [data-library="${shown}"] hamur-island`)].every(
        (island) => island.firstElementChild,
      )
    if (drawn()) return setSettled(shown)
    const observer = new MutationObserver(() => drawn() && setSettled(shown))
    observer.observe(element, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [waiting, shown])
  const markHydrated = useCallback(() => setHydrated(true), [])
  const examples = useMemo(() => {
    const parts = (
      <>
        {waiting && (
          <div key={settled} data-library={settled} style={{ display: 'contents' }}>
            <Playing page={page} file={file} library={settled as Library} gate={gate} />
          </div>
        )}
        <div key={shown} data-library={shown} style={waiting ? WAITING : { display: 'contents' }}>
          <Playing
            page={page}
            file={file}
            library={shown as Library}
            gate={gate}
            onMounted={markHydrated}
          />
        </div>
      </>
    )
    return made ? parts : <Suspense fallback={<Served html={server} />}>{parts}</Suspense>
  }, [waiting, settled, shown, page, file, gate, made, markHydrated])
  return (
    <div
      className={className}
      ref={mount}
      style={waiting || slow ? { position: 'relative' } : undefined}
    >
      {examples}
      {slow && <Said word="slow" />}
    </div>
  )
})

/** While `held`, the key that asked for the example stays down; true once the wait is long. */
function useHeld(held: boolean) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (!held) return
    const pressed = document.activeElement?.closest('button, [role="tab"]')
    pressed?.setAttribute('data-wait', '')
    const timer = setTimeout(() => {
      setSlow(true)
      say('slow')
    }, SLOW)
    return () => {
      pressed?.removeAttribute('data-wait')
      clearTimeout(timer)
      setSlow(false)
      say()
    }
  }, [held])
  return slow
}

/** The server's HTML of the stage, kept in view while a boundary it was dropped from loads its example. */
function Served({ html }: { html: { current: string } }) {
  return <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: html.current }} />
}

/** The example `file` of `library` on docs page `page`, or nothing when the library has none. */
export const Example = memo(function Example(props: {
  page: string
  file: string
  library: Library
}) {
  return (
    <Suspense>
      <Playing {...props} />
    </Suspense>
  )
})

const Playing = memo(function Playing({
  page,
  file,
  library,
  gate,
  onMounted,
}: {
  page: string
  file: string
  library: Library | 'web'
  gate?: Gate
  onMounted?: () => void
}) {
  if (gate) use(gate.promise)
  useEffect(() => onMounted?.(), [onMounted])
  // A React example reads its play props as it renders: a change of them renders it again.
  const [, rerender] = useReducer((n: number) => n + 1, 0)
  useEffect(() => (library === 'react' ? onPlay('react', rerender) : undefined), [library])
  const Component = library === 'web' ? webExampleOf(file) : exampleOf(page, library, file)
  return Component && <Component />
})
