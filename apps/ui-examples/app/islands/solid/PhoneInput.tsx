import { Field } from '@hamur/ui-solid/field'
import { PhoneInput } from '@hamur/ui-solid/phone-input'
import metadata from '@hamur/phone-data'
import { play } from './_play'

const countries = ['US', 'CA', 'GB', 'DE', 'FR', 'ES', 'IT', 'TR', 'JP', 'BR', 'IN', 'AU']
const names = new Intl.DisplayNames('en', { type: 'region' })

export default function PhoneInputExample() {
  return (
    <Field.Root name="phone" class="field">
      <Field.Label>Phone number</Field.Label>
      <PhoneInput.Root
        class="phone-input"
        metadata={metadata}
        countries={countries}
        defaultCountry="US"
        locale="en"
        {...play('Root')}
      >
        <PhoneInput.Trigger class="phone-input-trigger" aria-label="Country" {...play('Trigger')}>
          <PhoneInput.Flag {...play('Flag')} />
          <PhoneInput.CallingCode {...play('CallingCode')} />
          <PhoneInput.Icon class="phone-input-icon" {...play('Icon')} />
        </PhoneInput.Trigger>
        <PhoneInput.Input class="input phone-input-input" autocomplete="tel" {...play('Input')} />
        <PhoneInput.Portal {...play('Portal')}>
          <PhoneInput.Positioner
            class="phone-input-positioner"
            sideOffset={6}
            align="start"
            {...play('Positioner')}
          >
            <PhoneInput.Popup class="phone-input-popup" {...play('Popup')}>
              <PhoneInput.Search
                class="input phone-input-search"
                aria-label="Search countries"
                {...play('Search')}
              />
              <PhoneInput.Empty class="phone-input-empty" {...play('Empty')}>
                No country found
              </PhoneInput.Empty>
              <PhoneInput.List class="phone-input-list" {...play('List')}>
                {(region: string) => (
                  <PhoneInput.Item value={region} class="phone-input-item" {...play('Item')}>
                    <PhoneInput.Flag />
                    <span class="phone-input-name">{names.of(region)}</span>
                    <PhoneInput.CallingCode class="phone-input-code" />
                  </PhoneInput.Item>
                )}
              </PhoneInput.List>
            </PhoneInput.Popup>
          </PhoneInput.Positioner>
        </PhoneInput.Portal>
      </PhoneInput.Root>
      <Field.Description class="muted">Typing +49 switches the country.</Field.Description>
    </Field.Root>
  )
}
