import { ColorSwatch } from '@hamur/ui-react/color-swatch'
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
    <ul className="color-swatch-list">
      {colors.map(({ color, caption }) => (
        <li key={caption}>
          <ColorSwatch.Root
            className="color-swatch color-swatch-large"
            color={color}
            labels={labels}
            {...play('Root')}
          />
          <span className="muted">{caption}</span>
        </li>
      ))}
    </ul>
  )
}
