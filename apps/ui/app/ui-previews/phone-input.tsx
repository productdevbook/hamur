import metadata from '@hamur/phone-data'
import { Label } from '@hamur/ui/react/label'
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
} from '@hamur/ui/react/phone-input'

const countries = ['US', 'CA', 'GB', 'DE', 'FR', 'ES', 'IT', 'TR', 'JP', 'BR', 'IN', 'AU']

const names = new Intl.DisplayNames('en', { type: 'region' })

export default function PhoneInputDemo() {
  return (
    <div className="grid w-full max-w-sm gap-2">
      <Label htmlFor="phone">Phone number</Label>
      <PhoneInput metadata={metadata} countries={countries} defaultCountry="US" locale="en">
        <PhoneInputTrigger aria-label="Country">
          <PhoneInputFlag />
          <PhoneInputCallingCode />
          <PhoneInputIcon />
        </PhoneInputTrigger>
        <PhoneInputInput id="phone" name="phone" />
        <PhoneInputPortal>
          <PhoneInputPositioner align="start">
            <PhoneInputPopup>
              <PhoneInputSearch aria-label="Search countries" placeholder="Search countries" />
              <PhoneInputEmpty>No country found.</PhoneInputEmpty>
              <PhoneInputList>
                {(region: string) => (
                  <PhoneInputItem key={region} value={region}>
                    <PhoneInputFlag />
                    <span className="truncate">{names.of(region)}</span>
                    <PhoneInputCallingCode className="ms-auto" />
                    <PhoneInputItemIndicator />
                  </PhoneInputItem>
                )}
              </PhoneInputList>
            </PhoneInputPopup>
          </PhoneInputPositioner>
        </PhoneInputPortal>
      </PhoneInput>
    </div>
  )
}
