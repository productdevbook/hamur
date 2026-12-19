import { For } from 'solid-js'
import { ColorSwatch } from '@hamur/ui-solid/color-swatch'
import { play } from './_play'

const labels = {
  colorBlue: 'sky',
  transparentColorName: '{color}, {percent} see-through',
  noColor: 'Not set',
}

const colors = [
  { color: '#6699cc', caption: 'sky' },
  { color: 'rgb(229 72 77 / 0.5)', caption: 'red, 50% see-through' },
  { color: null, caption: 'Not set' },
]

export default function ColorSwatchLabelsExample() {
  return (
    <ul class="color-swatch-list">
      <For each={colors}>
        {(item) => (
          <li>
            <ColorSwatch.Root
              class="color-swatch color-swatch-large"
              color={item.color}
              labels={labels}
              {...play('Root')}
            />
            <span class="muted">{item.caption}</span>
          </li>
        )}
      </For>
    </ul>
  )
}
