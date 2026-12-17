import { Component } from '@angular/core'
import metadata from '@hamur/phone-data'
import { PhoneInputCollection } from '@hamur/ui-angular/phone-input'
import { Label } from '@hamur/ui/angular/label/label'
import {
  PhoneInput,
  PhoneInputCallingCode,
  PhoneInputEmpty,
  PhoneInputFlag,
  PhoneInputIcon,
  PhoneInputInput,
  PhoneInputItem,
  PhoneInputItemIndicator,
  PhoneInputList,
  PhoneInputPopup,
  PhoneInputPortal,
  PhoneInputPositioner,
  PhoneInputSearch,
  PhoneInputTrigger,
} from '@hamur/ui/angular/phone-input/phone-input'

const countries = ['US', 'CA', 'GB', 'DE', 'FR', 'ES', 'IT', 'TR', 'JP', 'BR', 'IN', 'AU']

const names = new Intl.DisplayNames('en', { type: 'region' })

@Component({
  selector: 'ui-phone-input-demo',
  imports: [
    Label,
    PhoneInputCollection,
    PhoneInput,
    PhoneInputCallingCode,
    PhoneInputEmpty,
    PhoneInputFlag,
    PhoneInputIcon,
    PhoneInputInput,
    PhoneInputItem,
    PhoneInputItemIndicator,
    PhoneInputList,
    PhoneInputPopup,
    PhoneInputPortal,
    PhoneInputPositioner,
    PhoneInputSearch,
    PhoneInputTrigger,
  ],
  template: `
    <div class="grid w-full max-w-sm gap-2">
      <label uiLabel for="phone">Phone number</label>
      <div
        uiPhoneInput
        [metadata]="metadata"
        [countries]="countries"
        defaultCountry="US"
        locale="en"
      >
        <button uiPhoneInputTrigger aria-label="Country">
          <span uiPhoneInputFlag></span>
          <span uiPhoneInputCallingCode></span>
          <span uiPhoneInputIcon></span>
        </button>
        <input uiPhoneInputInput id="phone" name="phone" />
        <ng-template uiPhoneInputPortal>
          <div uiPhoneInputPositioner align="start">
            <div uiPhoneInputPopup>
              <input
                uiPhoneInputSearch
                aria-label="Search countries"
                placeholder="Search countries"
              />
              <div uiPhoneInputEmpty>No country found.</div>
              <div uiPhoneInputList>
                <ng-template hamurPhoneInputCollection let-region>
                  <div uiPhoneInputItem [value]="region">
                    <span uiPhoneInputFlag></span>
                    <span class="truncate">{{ names.of(region) }}</span>
                    <span uiPhoneInputCallingCode class="ms-auto"></span>
                    <span uiPhoneInputItemIndicator></span>
                  </div>
                </ng-template>
              </div>
            </div>
          </div>
        </ng-template>
      </div>
    </div>
  `,
})
export default class Example {
  readonly metadata = metadata
  readonly countries = countries
  readonly names = names
}
