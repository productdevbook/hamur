import { For } from 'solid-js'
import { ColorSwatch } from '@hamur/ui-solid/color-swatch'
import { play } from './_play'

const colors = [
  { color: '#6699cc', caption: '#6699cc' },
  { color: 'rgb(229 72 77 / 0.5)', caption: 'Red at 50%' },
  { color: null, caption: 'None' },
]

export default function ColorSwatchExample() {
  return (
    <ul class="color-swatch-list">
      <For each={colors}>
        {(item) => (
          <li>
            <ColorSwatch.Root
              class="color-swatch color-swatch-large"
              color={item.color}
              {...play('Root')}
            />
            <span class="muted">{item.caption}</span>
          </li>
        )}
      </For>
    </ul>
  )
}
