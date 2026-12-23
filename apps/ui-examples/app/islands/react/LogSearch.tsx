import * as React from 'react'
import { Log } from '@hamur/ui-react/log'

const requests = ['GET /', 'GET /assets/app.js', 'POST /api/session', 'GET /api/projects']
const lines = Array.from({ length: 60 }, (_, index) => {
  const status = index % 11 === 10 ? 500 : index % 7 === 6 ? 404 : 200
  return `${requests[index % requests.length]} ${status} in ${8 + ((index * 13) % 90)} ms`
})

function highlight(root: Element | null, query: string) {
  const ranges: Range[] = []
  const needle = query.trim().toLowerCase()
  if (root && needle) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent!.toLowerCase()
      for (let at = text.indexOf(needle); at >= 0; at = text.indexOf(needle, at + needle.length)) {
        const found = new Range()
        found.setStart(node, at)
        found.setEnd(node, at + needle.length)
        ranges.push(found)
      }
    }
  }
  CSS.highlights?.set('log-search', new Highlight(...ranges))
  return ranges.length
}

export default function LogSearchExample() {
  const [query, setQuery] = React.useState('')
  const [matches, setMatches] = React.useState(0)
  const viewport = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    setMatches(highlight(viewport.current, query))
    return () => void CSS.highlights?.delete('log-search')
  }, [query])
  return (
    <div className="stack">
      <input
        type="search"
        className="log-input"
        aria-label="Highlight"
        placeholder="Highlight, for example 500"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <Log.Root className="log-box" announce="count">
        <Log.Viewport
          ref={viewport}
          className="log-viewport log-mono log-numbered"
          aria-label="Server requests"
        >
          <Log.Content>
            {lines.map((line, index) => (
              <Log.Item key={index} className="log-line">
                {line}
              </Log.Item>
            ))}
          </Log.Content>
        </Log.Viewport>
        <Log.JumpToEnd className="button log-jump" />
        <Log.Status />
      </Log.Root>
      <p className="muted">{matches} matches</p>
    </div>
  )
}
