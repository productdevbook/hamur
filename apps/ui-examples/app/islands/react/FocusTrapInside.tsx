import * as React from 'react'
import { FocusTrap } from '@hamur/ui-react/focus-trap'

export default function FocusTrapInsideExample() {
  const [open, setOpen] = React.useState(false)
  const [bold, setBold] = React.useState(false)
  const [italic, setItalic] = React.useState(false)
  const toolbarRef = React.useRef<HTMLDivElement>(null)
  return (
    <div className="stack">
      <button className="button" type="button" onClick={() => setOpen(true)}>
        Write a note
      </button>
      {open ? (
        <div className="focus-trap-editor">
          <div ref={toolbarRef} className="toolbar" role="toolbar" aria-label="Format">
            <button
              className="toolbar-button"
              type="button"
              aria-pressed={bold}
              onClick={() => setBold(!bold)}
            >
              Bold
            </button>
            <button
              className="toolbar-button"
              type="button"
              aria-pressed={italic}
              onClick={() => setItalic(!italic)}
            >
              Italic
            </button>
          </div>
          <FocusTrap
            className="focus-trap-region"
            inside={[toolbarRef]}
            onActiveChange={(active) => {
              if (!active) setOpen(false)
            }}
          >
            <label className="field">
              <span className="select-label">Note</span>
              <textarea
                className="input focus-trap-textarea"
                style={{
                  fontWeight: bold ? 600 : undefined,
                  fontStyle: italic ? 'italic' : undefined,
                }}
              />
            </label>
            <div className="actions">
              <button className="button" type="button" onClick={() => setOpen(false)}>
                Done
              </button>
            </div>
          </FocusTrap>
        </div>
      ) : null}
    </div>
  )
}
