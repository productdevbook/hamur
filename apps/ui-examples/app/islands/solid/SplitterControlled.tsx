import { createSignal, For } from 'solid-js'
import { Splitter } from '@hamur/ui-solid/splitter'

const layouts = [
  { code: 30, preview: 70 },
  { code: 50, preview: 50 },
  { code: 70, preview: 30 },
]

export default function SplitterControlledExample() {
  const [value, setValue] = createSignal<Record<string, number>>({ code: 50, preview: 50 })
  const [reason, setReason] = createSignal('none yet')
  return (
    <div class="stack splitter-example">
      <Splitter.Root
        class="splitter"
        value={value()}
        onValueChange={(next, details) => {
          setValue(next)
          setReason(details.reason)
        }}
      >
        <Splitter.Panel value="code" aria-label="Code" minSize={20} class="splitter-panel">
          <div class="splitter-pane">
            <p class="splitter-pane-title">Code</p>
          </div>
        </Splitter.Panel>
        <Splitter.Separator class="splitter-separator" />
        <Splitter.Panel value="preview" aria-label="Preview" minSize={20} class="splitter-panel">
          <div class="splitter-pane">
            <p class="splitter-pane-title">Preview</p>
          </div>
        </Splitter.Panel>
      </Splitter.Root>
      <div class="splitter-toolbar">
        <For each={layouts}>
          {(layout) => (
            <button type="button" class="button" onClick={() => setValue(layout)}>
              {layout.code} / {layout.preview}
            </button>
          )}
        </For>
      </div>
      <p class="muted">
        Code {Math.round(value().code)}% · Preview {Math.round(value().preview)}% · {reason()}
      </p>
    </div>
  )
}
