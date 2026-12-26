import { Fieldset } from '@hamur/ui-react/fieldset'
import { play } from './_play'

export default function FieldsetExample() {
  return (
    <Fieldset.Root className="stack" {...play('Root')}>
      <Fieldset.Legend {...play('Legend')}>Shipping address</Fieldset.Legend>
      <label className="field">
        Street
        <input className="input" name="address-line1" autoComplete="address-line1" />
      </label>
      <label className="field">
        City
        <input className="input" name="address-level2" autoComplete="address-level2" />
      </label>
    </Fieldset.Root>
  )
}
