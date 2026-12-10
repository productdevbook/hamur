import * as React from 'react'
import { Splitter } from '@hamur/ui-react/splitter'

const COOKIE = 'splitter-layout'

// An app reads the cookie on the server and passes it as defaultValue; the showcase has no server,
// so the Root mounts once the browser has read it.
function readLayout(): Record<string, number> | undefined {
  if (typeof document === 'undefined') return undefined
  const entry = document.cookie.split('; ').find((c) => c.startsWith(`${COOKIE}=`))
  if (!entry) return undefined
  try {
    return JSON.parse(decodeURIComponent(entry.slice(COOKIE.length + 1)))
  } catch {
    return undefined
  }
}

function writeLayout(value: Record<string, number>) {
  document.cookie = `${COOKIE}=${encodeURIComponent(JSON.stringify(value))}; path=/; max-age=31536000; samesite=lax`
}

const savedText = (value: Record<string, number> | undefined) =>
  value ? `Saved ${Math.round(value.list)} / ${Math.round(value.reader)}` : 'Nothing saved yet'

export default function SplitterPersistExample() {
  const [initial, setInitial] = React.useState<Record<string, number> | null>(null)
  const [saved, setSaved] = React.useState<Record<string, number> | undefined>(undefined)
  React.useEffect(() => {
    const layout = readLayout()
    setSaved(layout)
    setInitial(layout ?? { list: 40, reader: 60 })
  }, [])
  if (!initial) return <div className="stack splitter-example" />
  return (
    <div className="stack splitter-example">
      <Splitter.Root
        className="splitter"
        defaultValue={initial}
        onValueCommitted={(value) => {
          writeLayout(value)
          setSaved(value)
        }}
      >
        <Splitter.Panel value="list" aria-label="List" minSize={25} className="splitter-panel">
          <div className="splitter-pane">
            <p className="splitter-pane-title">List</p>
          </div>
        </Splitter.Panel>
        <Splitter.Separator className="splitter-separator" />
        <Splitter.Panel value="reader" aria-label="Reader" minSize={25} className="splitter-panel">
          <div className="splitter-pane">
            <p className="splitter-pane-title">Reader</p>
            <p className="muted">Resize, then reload the page: the layout comes back.</p>
          </div>
        </Splitter.Panel>
      </Splitter.Root>
      <p className="muted">{savedText(saved)}</p>
    </div>
  )
}
