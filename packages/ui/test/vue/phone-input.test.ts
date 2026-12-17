import { h, nextTick } from 'vue'
import { afterEach, describe, it } from 'vitest'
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
} from '../../vue/phone-input'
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
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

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

async function act(action: () => void) {
  action()
  await nextTick()
}

// The countries go through the List's `item` slot, which Base UI calls with each region.
const example = () =>
  h(PhoneInput, { metadata, countries, defaultCountry: 'US', locale: 'en' }, () => [
    h(PhoneInputTrigger, { 'aria-label': triggerLabel }, () => [
      h(PhoneInputFlag),
      h(PhoneInputCallingCode),
      h(PhoneInputIcon),
    ]),
    h(PhoneInputInput, { class: 'mt-7' }),
    h(PhoneInputPortal, null, () =>
      h(PhoneInputPositioner, null, () =>
        h(PhoneInputPopup, null, () => [
          h(PhoneInputSearch, { 'aria-label': searchLabel }),
          h(PhoneInputEmpty, null, () => 'No country found.'),
          h(PhoneInputList, null, {
            item: (region: string) =>
              h(PhoneInputItem, { key: region, value: region }, () => [
                h(PhoneInputFlag),
                h('span', countryNames[region]),
                h(PhoneInputCallingCode),
                h(PhoneInputItemIndicator),
              ]),
          }),
        ]),
      ),
    ),
  ])

describe('PhoneInput', () => {
  it('renders the trigger with the default country and the number field, with no popup', async () => {
    await render(example)
    expectField(classNames)
  })

  it('opens the popup with the countries, the chosen one marked', async () => {
    await render(example)
    await openPopup(act)
    expectPopup(classNames)
  })

  it('moves the trigger and the number to the country that is pressed', async () => {
    await render(example)
    await openPopup(act)
    await expectPick(act)
  })
})
