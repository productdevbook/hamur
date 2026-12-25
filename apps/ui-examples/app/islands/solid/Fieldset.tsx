import { Fieldset } from '@hamur/ui-solid/fieldset'
import { play } from './_play'

export default function FieldsetExample() {
  return (
    <Fieldset.Root class="stack" {...play('Root')}>
      <Fieldset.Legend {...play('Legend')}>Shipping address</Fieldset.Legend>
      <label class="field">
        Street
        <input class="input" name="address-line1" autocomplete="address-line1" />
      </label>
      <label class="field">
        City
        <input class="input" name="address-level2" autocomplete="address-level2" />
      </label>
    </Fieldset.Root>
  )
}
