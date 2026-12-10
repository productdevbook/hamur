import { Listbox } from '@hamur/ui-react/listbox'
import { play } from '../play'

const sizes = ['XS', 'S', 'M', 'L', 'XL']

export default function ListboxHorizontalExample() {
  return (
    <div className="field">
      <div id="listbox-size-label" className="listbox-label">
        Size
      </div>
      <Listbox.Root
        className="listbox listbox-horizontal"
        orientation="horizontal"
        defaultValue="M"
        aria-labelledby="listbox-size-label"
        {...play('Root')}
      >
        {sizes.map((size) => (
          <Listbox.Item key={size} value={size} className="listbox-chip" {...play('Item')}>
            <Listbox.ItemText {...play('ItemText')}>{size}</Listbox.ItemText>
          </Listbox.Item>
        ))}
      </Listbox.Root>
      <p className="muted">The left and right arrow keys move focus; right to left mirrors them.</p>
    </div>
  )
}
