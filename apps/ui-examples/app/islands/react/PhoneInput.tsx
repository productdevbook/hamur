import { Field } from '@hamur/ui-react/field'
import { PhoneInput } from '@hamur/ui-react/phone-input'
import metadata from '@hamur/phone-data'
import { play } from './_play'

const countries = ['US', 'CA', 'GB', 'DE', 'FR', 'ES', 'IT', 'TR', 'JP', 'BR', 'IN', 'AU']
const names = new Intl.DisplayNames('en', { type: 'region' })

export default function PhoneInputExample() {
  return (
    <Field.Root name="phone" className="field">
      <Field.Label>Phone number</Field.Label>
      <PhoneInput.Root
        className="phone-input"
        metadata={metadata}
        countries={countries}
        defaultCountry="US"
        locale="en"
        {...play('Root')}
      >
        <PhoneInput.Trigger
          className="phone-input-trigger"
          aria-label="Country"
          {...play('Trigger')}
        >
          <PhoneInput.Flag {...play('Flag')} />
          <PhoneInput.CallingCode {...play('CallingCode')} />
          <PhoneInput.Icon className="phone-input-icon" {...play('Icon')} />
        </PhoneInput.Trigger>
        <PhoneInput.Input
          className="input phone-input-input"
          autoComplete="tel"
          {...play('Input')}
        />
        <PhoneInput.Portal {...play('Portal')}>
          <PhoneInput.Positioner
            className="phone-input-positioner"
            sideOffset={6}
            align="start"
            {...play('Positioner')}
          >
            <PhoneInput.Popup className="phone-input-popup" {...play('Popup')}>
              <PhoneInput.Search
                className="input phone-input-search"
                aria-label="Search countries"
                {...play('Search')}
              />
              <PhoneInput.Empty className="phone-input-empty" {...play('Empty')}>
                No country found
              </PhoneInput.Empty>
              <PhoneInput.List className="phone-input-list" {...play('List')}>
                {(region: string) => (
                  <PhoneInput.Item
                    key={region}
                    value={region}
                    className="phone-input-item"
                    {...play('Item')}
                  >
                    <PhoneInput.Flag />
                    <span className="phone-input-name">{names.of(region)}</span>
                    <PhoneInput.CallingCode className="phone-input-code" />
                  </PhoneInput.Item>
                )}
              </PhoneInput.List>
            </PhoneInput.Popup>
          </PhoneInput.Positioner>
        </PhoneInput.Portal>
      </PhoneInput.Root>
      <Field.Description className="muted">Typing +49 switches the country.</Field.Description>
    </Field.Root>
  )
}
