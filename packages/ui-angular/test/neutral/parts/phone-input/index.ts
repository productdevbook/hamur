import { formatPhoneInput, getPhoneInputCountries, parsePhoneInput } from '@hamur/ui-core'
import {
  PhoneInputCallingCode,
  PhoneInputFlag,
  PhoneInputInput,
  PhoneInputRoot,
  PhoneInputTrigger,
  PhoneInputValue,
} from '../../../../src/phone-input'
import type { PartDef } from '../../renderer'
import { Combobox } from '../combobox'

const part = (directive: PartDef['directive'], tag: string) =>
  ({ kind: 'part', directive, tag, outputs: {} }) satisfies PartDef

/** The number's parts are the Phone Input's; the country picker's are the Combobox's. */
export const PhoneInput = {
  Root: {
    kind: 'part',
    directive: PhoneInputRoot,
    tag: 'div',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
      onCountryChange: ['countryChange', (event) => [event.country, event.details]],
      onValueInvalid: ['valueInvalid', (event) => [event.value, event.details]],
    },
  } satisfies PartDef,
  Trigger: part(PhoneInputTrigger, 'button'),
  Value: part(PhoneInputValue, 'span'),
  Flag: part(PhoneInputFlag, 'span'),
  CallingCode: part(PhoneInputCallingCode, 'span'),
  Input: part(PhoneInputInput, 'input'),
  Icon: Combobox.Icon,
  Portal: Combobox.Portal,
  Positioner: Combobox.Positioner,
  Popup: Combobox.Popup,
  Search: Combobox.Input,
  List: Combobox.List,
  Group: Combobox.Group,
  GroupLabel: Combobox.GroupLabel,
  Separator: Combobox.Separator,
  Item: Combobox.Item,
  ItemIndicator: Combobox.ItemIndicator,
  Empty: Combobox.Empty,
  Status: Combobox.Status,
  format: formatPhoneInput,
  parse: parsePhoneInput,
  getCountries: getPhoneInputCountries,
}
