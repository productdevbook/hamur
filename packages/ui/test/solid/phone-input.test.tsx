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
} from '../../solid/phone-input.tsx'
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
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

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

function Example() {
  return (
    <PhoneInput metadata={metadata} countries={countries} defaultCountry="US" locale="en">
      <PhoneInputTrigger aria-label={triggerLabel}>
        <PhoneInputFlag />
        <PhoneInputCallingCode />
        <PhoneInputIcon />
      </PhoneInputTrigger>
      <PhoneInputInput class="mt-7" />
      <PhoneInputPortal>
        <PhoneInputPositioner>
          <PhoneInputPopup>
            <PhoneInputSearch aria-label={searchLabel} />
            <PhoneInputEmpty>No country found.</PhoneInputEmpty>
            <PhoneInputList>
              {(region: string) => (
                <PhoneInputItem value={region}>
                  <PhoneInputFlag />
                  <span>{countryNames[region]}</span>
                  <PhoneInputCallingCode />
                  <PhoneInputItemIndicator />
                </PhoneInputItem>
              )}
            </PhoneInputList>
          </PhoneInputPopup>
        </PhoneInputPositioner>
      </PhoneInputPortal>
    </PhoneInput>
  )
}

describe('PhoneInput', () => {
  it('renders the trigger with the default country and the number field, with no popup', async () => {
    await render(() => <Example />)
    expectField(classNames)
  })

  it('opens the popup with the countries, the chosen one marked', async () => {
    await render(() => <Example />)
    await openPopup(interact)
    expectPopup(classNames)
  })

  it('moves the trigger and the number to the country that is pressed', async () => {
    await render(() => <Example />)
    await openPopup(interact)
    await expectPick(interact)
  })
})
