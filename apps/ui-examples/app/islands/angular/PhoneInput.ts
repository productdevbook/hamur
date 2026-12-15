import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { PhoneInput } from '@hamur/ui-angular/phone-input'
import metadata from '@hamur/phone-data'

@Component({
  selector: 'phone-input-example',
  imports: [Field, PhoneInput],
  template: `
    <div hamurFieldRoot name="phone" class="field">
      <label hamurFieldLabel>Phone number</label>
      <div
        hamurPhoneInputRoot
        class="phone-input"
        [metadata]="metadata"
        [countries]="countries"
        defaultCountry="US"
        locale="en"
      >
        <button hamurPhoneInputTrigger class="phone-input-trigger" aria-label="Country">
          <span hamurPhoneInputFlag></span>
          <span hamurPhoneInputCallingCode></span>
          <span hamurPhoneInputIcon class="phone-input-icon"></span>
        </button>
        <input hamurPhoneInputInput class="input phone-input-input" autocomplete="tel" />
        <ng-template hamurPhoneInputPortal>
          <div
            hamurPhoneInputPositioner
            class="phone-input-positioner"
            [sideOffset]="6"
            align="start"
          >
            <div hamurPhoneInputPopup class="phone-input-popup">
              <input
                hamurPhoneInputSearch
                class="input phone-input-search"
                aria-label="Search countries"
              />
              <div hamurPhoneInputEmpty class="phone-input-empty">No country found</div>
              <div hamurPhoneInputList class="phone-input-list">
                <ng-template hamurPhoneInputCollection let-region>
                  <div hamurPhoneInputItem [value]="region" class="phone-input-item">
                    <span hamurPhoneInputFlag></span>
                    <span class="phone-input-name">{{ names.of(region) }}</span>
                    <span hamurPhoneInputCallingCode class="phone-input-code"></span>
                  </div>
                </ng-template>
              </div>
            </div>
          </div>
        </ng-template>
      </div>
      <p hamurFieldDescription class="muted">Typing +49 switches the country.</p>
    </div>
  `,
})
export default class Example {
  metadata = metadata
  countries = ['US', 'CA', 'GB', 'DE', 'FR', 'ES', 'IT', 'TR', 'JP', 'BR', 'IN', 'AU']
  names = new Intl.DisplayNames('en', { type: 'region' })
}
