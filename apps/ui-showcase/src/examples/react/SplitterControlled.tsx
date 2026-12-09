import * as React from 'react'
import { Splitter } from '@hamur/ui-react/splitter'

const layouts = [
  { code: 30, preview: 70 },
  { code: 50, preview: 50 },
  { code: 70, preview: 30 },
]

export default function SplitterControlledExample() {
  const [value, setValue] = React.useState<Record<string, number>>({ code: 50, preview: 50 })
  const [reason, setReason] = React.useState('none yet')
  return (
    <div className="stack splitter-example">
      <Splitter.Root
        className="splitter"
        value={value}
        onValueChange={(next, details) => {
          setValue(next)
          setReason(details.reason)
        }}
      >
        <Splitter.Panel value="code" aria-label="Code" minSize={20} className="splitter-panel">
          <div className="splitter-pane">
            <p className="splitter-pane-title">Code</p>
          </div>
        </Splitter.Panel>
        <Splitter.Separator className="splitter-separator" />
        <Splitter.Panel
          value="preview"
          aria-label="Preview"
          minSize={20}
          className="splitter-panel"
        >
          <div className="splitter-pane">
            <p className="splitter-pane-title">Preview</p>
          </div>
        </Splitter.Panel>
      </Splitter.Root>
      <div className="splitter-toolbar">
        {layouts.map((layout) => (
          <button
            key={layout.code}
            type="button"
            className="button"
            onClick={() => setValue(layout)}
          >
            {layout.code} / {layout.preview}
          </button>
        ))}
      </div>
      <p className="muted">
        Code {Math.round(value.code)}% · Preview {Math.round(value.preview)}% · {reason}
      </p>
    </div>
  )
}
