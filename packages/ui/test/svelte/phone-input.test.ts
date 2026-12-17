import { afterEach, describe, it } from 'vitest'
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
import PhoneInputFixture from './fixtures/PhoneInputFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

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

const props = { metadata, countries, countryNames, triggerLabel, searchLabel }

describe('PhoneInput', () => {
  it('renders the trigger with the default country and the number field, with no popup', async () => {
    await mount(PhoneInputFixture, props)
    expectField(classNames)
  })

  it('opens the popup with the countries, the chosen one marked', async () => {
    await mount(PhoneInputFixture, props)
    await openPopup(interact)
    expectPopup(classNames)
  })

  it('moves the trigger and the number to the country that is pressed', async () => {
    await mount(PhoneInputFixture, props)
    await openPopup(interact)
    await expectPick(interact)
  })
})
