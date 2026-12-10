import { createSignal } from 'solid-js'
import { Splitter } from '@hamur/ui-solid/splitter'

const COOKIE = 'splitter-layout'

// An app reads the cookie on the server and passes it as defaultValue; the showcase has no server.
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
  const initial = readLayout()
  const [saved, setSaved] = createSignal(initial)
  return (
    <div class="stack splitter-example">
      <Splitter.Root
        class="splitter"
        defaultValue={initial ?? { list: 40, reader: 60 }}
        onValueCommitted={(value) => {
          writeLayout(value)
          setSaved(value)
        }}
      >
        <Splitter.Panel value="list" aria-label="List" minSize={25} class="splitter-panel">
          <div class="splitter-pane">
            <p class="splitter-pane-title">List</p>
          </div>
        </Splitter.Panel>
        <Splitter.Separator class="splitter-separator" />
        <Splitter.Panel value="reader" aria-label="Reader" minSize={25} class="splitter-panel">
          <div class="splitter-pane">
            <p class="splitter-pane-title">Reader</p>
            <p class="muted">Resize, then reload the page: the layout comes back.</p>
          </div>
        </Splitter.Panel>
      </Splitter.Root>
      <p class="muted">{savedText(saved())}</p>
    </div>
  )
}
