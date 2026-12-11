import { createSignal } from 'solid-js'
import { Toolbar } from '@hamur/ui-solid/toolbar'
import { play } from './_play'

export default function ToolbarExample() {
  const [last, setLast] = createSignal('nothing yet')
  return (
    <div class="stack">
      <Toolbar.Root class="toolbar" aria-label="Formatting" {...play('Root')}>
        <Toolbar.Group class="toolbar-group" aria-label="Text style" {...play('Group')}>
          <Toolbar.Button
            class="toolbar-button"
            onClick={() => setLast('Bold')}
            {...play('Button')}
          >
            Bold
          </Toolbar.Button>
          <Toolbar.Button
            class="toolbar-button"
            onClick={() => setLast('Italic')}
            {...play('Button')}
          >
            Italic
          </Toolbar.Button>
        </Toolbar.Group>
        <Toolbar.Separator class="toolbar-separator" {...play('Separator')} />
        <Toolbar.Button
          class="toolbar-button"
          disabled
          onClick={() => setLast('Strike')}
          {...play('Button')}
        >
          Strike
        </Toolbar.Button>
        <Toolbar.Separator class="toolbar-separator" {...play('Separator')} />
        <Toolbar.Input
          class="input toolbar-input"
          aria-label="Font size"
          defaultValue="14"
          {...play('Input')}
        />
        <Toolbar.Link class="toolbar-link" href="#toolbar" {...play('Link')}>
          Edited 51m ago
        </Toolbar.Link>
      </Toolbar.Root>
      <p class="muted">Last pressed: {last()}</p>
    </div>
  )
}
