/**
 * An example of the five libraries on the server and in the browser: React's as a component of
 * the page, the others as islands (`../ui-examples`).
 */
import {
  memo,
  Suspense,
  startTransition,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react'
import { exampleOf, onPlay, type Library } from '../lib/examples'
import { webExampleOf } from '../lib/web'

/** An example waiting for its island to draw: laid out where it will show, not seen. */
const WAITING = {
  position: 'absolute',
  insetInline: 0,
  top: 0,
  visibility: 'hidden',
  pointerEvents: 'none',
} as const

/**
 * The example `file` in `library`, the one the page shows. The server renders the page's first
 * library only (React: the address's `?framework=` is read once the page has hydrated); choosing
 * another tab renders that library's example once it has loaded, and an island hydrates when it
 * shows (`on="visible"`). The previous example stays until the new one has drawn, so the stage is
 * never empty. React drops the server's HTML of a boundary that receives new children before it
 * hydrates, and so does one under a context provider whose value changed (the framework tab's): the
 * memo keeps a re-render of the page from reaching it, and the server's HTML stays in view until the
 * example it was dropped for has loaded.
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
  const [settled, setSettled] = useState(shown)
  useEffect(() => {
    if (hydrated && library !== shown) startTransition(() => setShown(library))
  }, [hydrated, library, shown])
  const mount = useRef<HTMLDivElement>(null)
  const server = useRef('')
  useLayoutEffect(() => {
    server.current = mount.current?.innerHTML ?? ''
  }, [])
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
  const examples = useMemo(
    () => (
      <Suspense fallback={<Served html={server} />}>
        {waiting && (
          <div key={settled} data-library={settled} style={{ display: 'contents' }}>
            <Playing page={page} file={file} library={settled as Library} />
          </div>
        )}
        <div key={shown} data-library={shown} style={waiting ? WAITING : { display: 'contents' }}>
          <Playing page={page} file={file} library={shown as Library} onMounted={markHydrated} />
        </div>
      </Suspense>
    ),
    [waiting, settled, shown, page, file, markHydrated],
  )
  return (
    <div className={className} ref={mount} style={waiting ? { position: 'relative' } : undefined}>
      {examples}
    </div>
  )
})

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
  onMounted,
}: {
  page: string
  file: string
  library: Library | 'web'
  onMounted?: () => void
}) {
  useEffect(() => onMounted?.(), [onMounted])
  // A React example reads its play props as it renders: a change of them renders it again.
  const [, rerender] = useReducer((n: number) => n + 1, 0)
  useEffect(() => (library === 'react' ? onPlay('react', rerender) : undefined), [library])
  const Component = library === 'web' ? webExampleOf(file) : exampleOf(page, library, file)
  return Component && <Component />
})
