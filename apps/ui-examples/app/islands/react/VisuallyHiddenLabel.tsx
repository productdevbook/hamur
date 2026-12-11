import { VisuallyHidden } from '@hamur/ui-react/visually-hidden'
import { play } from './_play'

export default function VisuallyHiddenLabelExample() {
  return (
    <div className="stack vh-frame">
      <label>
        <VisuallyHidden {...play('VisuallyHidden')}>Search invoices</VisuallyHidden>
        <input className="input" type="search" placeholder="Search invoices" />
      </label>
    </div>
  )
}
