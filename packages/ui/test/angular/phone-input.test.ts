import '@angular/compiler'
import { afterEach, describe, it } from 'vitest'
import { PhoneInputCollection } from '@hamur/ui-angular/phone-input'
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
} from '../../angular/phone-input/phone-input.ts'
import * as styles from '../../styles/phone-input.ts'
import { cn } from '../../styles/utils.ts'
import {
  countries,
  countryNames,
  expectField,
  expectPick,
  expectPopup,
  metadata,
  openPopup,
  searchLabel,
  triggerLabel,
} from '../phone-input-fixture.ts'
import { renderTemplate } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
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
]

const classNames = {
  root: styles.phoneInputClassName,
  trigger: styles.phoneInputTriggerClassName,
  flag: styles.phoneInputFlagClassName,
  callingCode: styles.phoneInputCallingCodeClassName,
  icon: styles.phoneInputIconClassName,
  input: cn(styles.phoneInputInputClassName, 'mt-7'),
  positioner: styles.phoneInputPositionerClassName,
  popup: styles.phoneInputPopupClassName,
  search: styles.phoneInputSearchClassName,
  empty: styles.phoneInputEmptyClassName,
  list: styles.phoneInputListClassName,
  item: styles.phoneInputItemClassName,
  itemIndicator: styles.phoneInputItemIndicatorClassName,
}

const json = (value: unknown) => JSON.stringify(value).replaceAll('"', "'")

// A bound class (`[class]`) goes to the `class` input; Angular writes a static one itself.
const template = `<div uiPhoneInput [metadata]="${json(metadata)}" [countries]="${json(countries)}" defaultCountry="US" locale="en">
  <button uiPhoneInputTrigger aria-label="${triggerLabel}">
    <span uiPhoneInputFlag></span>
    <span uiPhoneInputCallingCode></span>
    <span uiPhoneInputIcon></span>
  </button>
  <input uiPhoneInputInput [class]="'mt-7'" />
  <ng-template uiPhoneInputPortal>
    <div uiPhoneInputPositioner>
      <div uiPhoneInputPopup>
        <input uiPhoneInputSearch aria-label="${searchLabel}" />
        <div uiPhoneInputEmpty>No country found.</div>
        <div uiPhoneInputList>
          <ng-template hamurPhoneInputCollection let-region>
            <div uiPhoneInputItem [value]="region">
              <span uiPhoneInputFlag></span>
              <span>{{ ${json(countryNames)}[region] }}</span>
              <span uiPhoneInputCallingCode></span>
              <span uiPhoneInputItemIndicator></span>
            </div>
          </ng-template>
        </div>
      </div>
    </div>
  </ng-template>
</div>`

async function act(action: () => void) {
  action()
  await flush()
}

describe('PhoneInput', () => {
  it('renders the trigger with the default country and the number field, with no popup', async () => {
    await renderTemplate(parts, template)
    await flush()
    expectField(classNames)
  })

  it('opens the popup with the countries, the chosen one marked', async () => {
    await renderTemplate(parts, template)
    await flush()
    await openPopup(act)
    expectPopup(classNames)
  })

  it('moves the trigger and the number to the country that is pressed', async () => {
    await renderTemplate(parts, template)
    await flush()
    await openPopup(act)
    await expectPick(act)
  })
})
