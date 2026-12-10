import { VisuallyHidden } from '@hamur/ui-solid/visually-hidden'
import { play } from '../play'

export default function VisuallyHiddenLabelExample() {
  return (
    <div class="stack vh-frame">
      <label>
        <VisuallyHidden {...play('VisuallyHidden')}>Search invoices</VisuallyHidden>
        <input class="input" type="search" placeholder="Search invoices" />
      </label>
    </div>
  )
}
