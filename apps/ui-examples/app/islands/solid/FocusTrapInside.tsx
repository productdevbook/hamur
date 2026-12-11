import { createSignal, Show } from 'solid-js'
import { FocusTrap } from '@hamur/ui-solid/focus-trap'

export default function FocusTrapInsideExample() {
  const [open, setOpen] = createSignal(false)
  const [bold, setBold] = createSignal(false)
  const [italic, setItalic] = createSignal(false)
  let toolbar: HTMLDivElement | undefined
  return (
    <div class="stack">
      <button class="button" type="button" onClick={() => setOpen(true)}>
        Write a note
      </button>
      <Show when={open()}>
        <div class="focus-trap-editor">
          <div
            ref={(element) => (toolbar = element)}
            class="toolbar"
            role="toolbar"
            aria-label="Format"
          >
            <button
              class="toolbar-button"
              type="button"
              aria-pressed={bold() ? 'true' : 'false'}
              onClick={() => setBold(!bold())}
            >
              Bold
            </button>
            <button
              class="toolbar-button"
              type="button"
              aria-pressed={italic() ? 'true' : 'false'}
              onClick={() => setItalic(!italic())}
            >
              Italic
            </button>
          </div>
          <FocusTrap
            class="focus-trap-region"
            inside={() => [toolbar]}
            onActiveChange={(active: boolean) => {
              if (!active) setOpen(false)
            }}
          >
            <label class="field">
              <span class="select-label">Note</span>
              <textarea
                class="input focus-trap-textarea"
                style={{
                  'font-weight': bold() ? '600' : undefined,
                  'font-style': italic() ? 'italic' : undefined,
                }}
              />
            </label>
            <div class="actions">
              <button class="button" type="button" onClick={() => setOpen(false)}>
                Done
              </button>
            </div>
          </FocusTrap>
        </div>
      </Show>
    </div>
  )
}
