import { Component } from '@angular/core'
import { Fieldset } from '@hamur/ui-angular/fieldset'

@Component({
  selector: 'fieldset-example',
  imports: [Fieldset],
  template: `
    <fieldset hamurFieldsetRoot class="stack">
      <div hamurFieldsetLegend>Shipping address</div>
      <label class="field">
        Street
        <input class="input" name="address-line1" autocomplete="address-line1" />
      </label>
      <label class="field">
        City
        <input class="input" name="address-level2" autocomplete="address-level2" />
      </label>
    </fieldset>
  `,
})
export default class Example {}
