import { createSignal } from 'solid-js'
import { Composite } from '@hamur/ui-solid/composite'
import { play } from './_play'

const button = (props: Record<string, unknown>) => <button type="button" {...props} />
const input = (props: Record<string, unknown>) => <input value="14" {...props} />

export default function CompositeExample() {
  const [last, setLast] = createSignal('nothing yet')
  return (
    <div class="stack">
      <Composite.Root
        class="toolbar"
        role="toolbar"
        aria-label="Text formatting"
        orientation="horizontal"
        enableHomeAndEndKeys
        {...play('Root')}
      >
        <Composite.Item
          class="toolbar-button"
          render={button}
          onClick={() => setLast('Bold')}
          {...play('Item')}
        >
          Bold
        </Composite.Item>
        <Composite.Item
          class="toolbar-button"
          render={button}
          onClick={() => setLast('Italic')}
          {...play('Item')}
        >
          Italic
        </Composite.Item>
        <Composite.Item
          class="toolbar-button"
          render={button}
          onClick={() => setLast('Underline')}
          {...play('Item')}
        >
          Underline
        </Composite.Item>
        <Composite.Item class="toolbar-button" render={button} disabled {...play('Item')}>
          Strike
        </Composite.Item>
        <Composite.Item
          class="input toolbar-input"
          render={input}
          aria-label="Font size"
          {...play('Item')}
        />
      </Composite.Root>
      <p class="muted">Last pressed: {last()}</p>
    </div>
  )
}
