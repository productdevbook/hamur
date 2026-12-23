/**
 * A live look at a component beside a list of them: its React example, what it is and its keys. It
 * shows the row the reader rests on or focuses; on a narrow window it opens under the row a tap
 * picks, and a second tap goes to the page. The rows are links with `data-component`.
 */
import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { drawnKeys, KEYS, keyName } from '../lib/keys'
import { pageOf, type DocPage } from '../lib/pages'
import { Cap } from './Cap'
import { useLookShape } from '../lib/look-shapes'
import { useExampleStyles } from './example-styles'
import { useNear } from './near'
import { Example } from './Stage'
import { Wait } from './Wait'
import '../lib/peek.css'

/** Under this width the list has no column beside it. */
const NARROW = '(max-width: 1120px)'
const REST = 110

export function usePeek(first: string) {
  const [id, setId] = useState(first)
  const [narrow, setNarrow] = useState(false)
  /** On a narrow window nothing opens until the reader asks. */
  const [asked, setAsked] = useState(false)
  const timer = useRef(0)
  useEffect(() => {
    const query = window.matchMedia(NARROW)
    const read = () => setNarrow(query.matches)
    read()
    query.addEventListener('change', read)
    return () => {
      query.removeEventListener('change', read)
      window.clearTimeout(timer.current)
    }
  }, [])
  const rowOf = (target: EventTarget) =>
    (target as Element).closest<HTMLElement>('a[data-component]')?.dataset.component
  return {
    /** The row's `data-component`. */
    id,
    page: pageOf(id)!,
    /** The look opens under its row, not beside the list. */
    inline: narrow && asked,
    onClick: (e: MouseEvent) => {
      const row = rowOf(e.target)
      // A key press on a link (`detail` 0) always goes to its page.
      if (!row || !narrow || e.detail === 0 || e.metaKey || e.ctrlKey || e.shiftKey) return
      if (asked && row === id) return
      e.preventDefault()
      e.stopPropagation()
      setAsked(true)
      setId(row)
    },
    rest: {
      onPointerOver: (e: PointerEvent) => {
        const row = rowOf(e.target)
        if (!row || narrow || e.pointerType !== 'mouse') return
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => setId(row), REST)
      },
      onPointerOut: () => window.clearTimeout(timer.current),
      onFocus: (e: FocusEvent) => {
        const row = rowOf(e.target)
        if (row && !narrow && e.target.matches(':focus-visible')) setId(row)
      },
    },
  }
}

const GLYPHS: Record<string, string> = {
  '↑': 'ArrowUp',
  '↓': 'ArrowDown',
  '←': 'ArrowLeft',
  '→': 'ArrowRight',
  '⌘': 'Meta',
  Cmd: 'Meta',
  Arrows: 'ArrowUp ArrowDown ArrowLeft ArrowRight',
}

/** The keys a component names in the list (`↑ ↓`, `Shift+Tab`), as caps. */
const keysOfPage = (page: DocPage) => {
  const names = page.keys
    .flatMap((keys) => keys.replace(/Page (Up|Down)/g, 'Page$1').split(/[\s,/+]+/))
    .flatMap((key) => (GLYPHS[key] ?? key).split(' '))
    .map(keyName)
    .filter((key) => key in KEYS)
  return drawnKeys([{ chords: [names], does: '', part: '' }])
}

export function Peek({
  page,
  href,
  words = { open: `Open ${page.label}`, none: 'It lists no keys of its own.' },
  children,
}: {
  page: DocPage
  href: string
  /** The link's text and what a component with no keys says, on a page with words of its own. */
  words?: { open: string; none: string }
  /** What stands between the keys and the link. */
  children?: ReactNode
}) {
  const keys = keysOfPage(page)
  return (
    <aside className="u-peek" aria-label="Preview" data-peek={page.id}>
      <LiveLook page={page} />
      <h3>{page.label}</h3>
      {page.blurb && <p lang="en">{page.blurb}</p>}
      <p>
        {keys.length > 0 ? (
          keys.map((key) => <Cap key={key} name={key} />)
        ) : (
          <span className="u-muted">{words.none}</span>
        )}
      </p>
      {children}
      <p>
        <a className="u-btn" data-variant="primary" href={href}>
          {words.open}
        </a>
      </p>
    </aside>
  )
}

/** The example, once the look is near the window and its stylesheet has loaded. */
export function LiveLook({ page }: { page: DocPage }) {
  const box = useRef<HTMLDivElement>(null)
  const near = useNear(box)
  const { ready, failed, retry } = useExampleStyles(near ? page.id : null)
  const shape = useLookShape('peek', page.id)
  // An example that focuses itself as it opens would take the reader out of the list.
  const shownAt = useRef(0)
  useEffect(() => {
    if (ready) shownAt.current = performance.now()
  }, [ready])
  return (
    <div
      ref={box}
      className="u-peek-stage"
      onFocus={(e) => {
        if (performance.now() - shownAt.current > 400) return
        const from = e.relatedTarget as HTMLElement | null
        if (from && !e.currentTarget.contains(from)) from.focus({ preventScroll: true })
      }}
    >
      {page.file ? (
        <Wait key={page.id} shape={shape} pending={!ready} failed={failed} onRetry={retry}>
          <div className="cp-mount">
            <Example page={page.id} file={page.file} library="react" />
          </div>
        </Wait>
      ) : (
        <p className="u-muted">This one draws nothing. Its page shows the code.</p>
      )}
    </div>
  )
}
