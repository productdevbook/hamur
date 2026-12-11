import { ColorSwatch } from '@hamur/ui-react/color-swatch'
import { play } from './_play'

const colors = [
  { color: '#6699cc', caption: '#6699cc' },
  { color: 'rgb(229 72 77 / 0.5)', caption: 'Red at 50%' },
  { color: null, caption: 'None' },
]

export default function ColorSwatchExample() {
  return (
    <ul className="color-swatch-list">
      {colors.map(({ color, caption }) => (
        <li key={caption}>
          <ColorSwatch.Root
            className="color-swatch color-swatch-large"
            color={color}
            {...play('Root')}
          />
          <span className="muted">{caption}</span>
        </li>
      ))}
    </ul>
  )
}
