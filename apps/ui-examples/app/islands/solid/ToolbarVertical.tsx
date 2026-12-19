import { createSignal, For } from 'solid-js'
import { Toolbar } from '@hamur/ui-solid/toolbar'
import { play } from './_play'

const TOOLS = ['Select', 'Pen', 'Eraser']
const ZOOM = ['Zoom in', 'Zoom out']

export default function ToolbarVerticalExample() {
  const [last, setLast] = createSignal('nothing yet')
  return (
    <div class="stack">
      <Toolbar.Root
        class="toolbar toolbar-vertical"
        aria-label="Drawing tools"
        orientation="vertical"
        {...play('Root')}
      >
        <Toolbar.Group class="toolbar-group" aria-label="Tools" {...play('Group')}>
          <For each={TOOLS}>
            {(name) => (
              <Toolbar.Button
                class="toolbar-button"
                onClick={() => setLast(name)}
                {...play('Button')}
              >
                {name}
              </Toolbar.Button>
            )}
          </For>
        </Toolbar.Group>
        <Toolbar.Separator class="toolbar-separator" {...play('Separator')} />
        <For each={ZOOM}>
          {(name) => (
            <Toolbar.Button
              class="toolbar-button"
              onClick={() => setLast(name)}
              {...play('Button')}
            >
              {name}
            </Toolbar.Button>
          )}
        </For>
      </Toolbar.Root>
      <p class="muted">Last pressed: {last()}</p>
    </div>
  )
}
