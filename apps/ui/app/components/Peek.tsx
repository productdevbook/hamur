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
} from 'react'
import { drawnKeys, KEYS, keyName } from '../lib/keys'
import { exampleStyles } from '../lib/examples'
import { pageOf, type DocPage } from '../lib/pages'
import { Cap } from './Cap'
import { Example } from './Stage'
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
    page: pageOf(id)!,
    /** The look opens under its row, not beside the list. */
    inline: narrow && asked,
    onClick: (e: MouseEvent) => {
      const row = rowOf(e.target)
      // A key press on a link (`detail` 0) always goes to its page.
      if (!row || !narrow || e.detail === 0 || e.metaKey || e.ctrlKey || e.shiftKey) return
      if (asked && row === id) return
      e.preventDefault()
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
    .flatMap(([keys]) => keys.replace(/Page (Up|Down)/g, 'Page$1').split(/[\s,/+]+/))
    .flatMap((key) => (GLYPHS[key] ?? key).split(' '))
    .map(keyName)
    .filter((key) => key in KEYS)
  return drawnKeys([{ chords: [names], does: '', part: '' }])
}

export function Peek({ page, href }: { page: DocPage; href: string }) {
  const keys = keysOfPage(page)
  return (
    <aside className="u-peek" aria-label="Preview" data-peek={page.id}>
      <Live page={page} />
      <h3>{page.label}</h3>
      {page.blurb && <p>{page.blurb}</p>}
      <p>
        {keys.length > 0 ? (
          keys.map((key) => <Cap key={key} name={key} />)
        ) : (
          <span className="u-muted">It lists no keys of its own.</span>
        )}
      </p>
      <p>
        <a className="u-btn" data-variant="primary" href={href}>
          Open {page.label}
        </a>
      </p>
    </aside>
  )
}

/** The example, once the look is near the window and its stylesheet has loaded. */
function Live({ page }: { page: DocPage }) {
  const box = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  const [ready, setReady] = useState('')
  useEffect(() => {
    const seen = new IntersectionObserver(
      (entries) => entries.some((entry) => entry.isIntersecting) && setNear(true),
      { rootMargin: '200px' },
    )
    seen.observe(box.current!)
    return () => seen.disconnect()
  }, [])
  useEffect(() => {
    if (!near) return
    let live = true
    const sheet = document.createElement('link')
    sheet.rel = 'stylesheet'
    const show = () => live && setReady(page.id)
    sheet.onload = show
    sheet.onerror = show
    void exampleStyles(page.id).then((url) => {
      if (!live) return
      if (!url) return show()
      sheet.href = url
      document.head.append(sheet)
    })
    return () => {
      live = false
      sheet.remove()
    }
  }, [near, page.id])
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
        ready === page.id && (
          <div className="cp-mount">
            <Example page={page.id} file={page.file} library="react" />
          </div>
        )
      ) : (
        <p className="u-muted">This one draws nothing. Its page shows the code.</p>
      )}
    </div>
  )
}
