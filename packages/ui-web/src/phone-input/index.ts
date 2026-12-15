import { formatPhoneInput, getPhoneInputCountries, parsePhoneInput } from '@hamur/ui-core'
import {
  phoneInputCallingCodeState,
  phoneInputFlagState,
  phoneInputModel,
  phoneInputPrimitive,
  phoneInputTags,
  phoneInputValueState,
} from '@hamur/ui-dom/phone-input'
import type { PhoneInputView } from '@hamur/ui-dom/phone-input'
import { comboboxInput } from '../internals/combobox'
import type { FormControl } from '../internals/form'
import { formattedRoot } from '../internals/formatted-input'
import {
  emptyHooks,
  filteredList,
  groupHooks,
  indicatorHooks,
  itemHooks,
  liveHooks,
} from '../internals/list'
import { listForm } from '../internals/list-form'
import { definePopup } from '../internals/popup'
import { ELEMENT_PREFIX } from '../internals/prefix'
import type { PartHooks } from '../internals/primitive'
import { fallbackText } from '../internals/text'

type Props = Record<string, any>
type ControlRest =
  ConstructorParameters<typeof FormControl> extends [unknown, unknown, ...infer R] ? R : never

const ROOT = `${ELEMENT_PREFIX}-phone-input`
const ITEM = `${ROOT}-item`

const PhoneForm = listForm({ slots: ['valueInput', 'countryInput'], main: 'valueInput' })

/** The Field's control is the Input's `<input>`: the `id` a `<label for>` points at is the author's. */
class phoneForm extends PhoneForm {
  constructor(element: HTMLElement, _target: () => HTMLElement, ...rest: ControlRest) {
    super(
      element,
      () => element.querySelector<HTMLElement>(`${element.localName}-control > input`) ?? element,
      ...rest,
    )
  }
}

/** The value of the item `host` is in, else `undefined`: the country's. */
const itemRegion = (host: Element) => {
  const item = host.closest(ITEM) as Props | null
  return item
    ? ((item.value ?? item.getAttribute('value') ?? undefined) as string | undefined)
    : undefined
}

/** Where a calling code is: in an item, in the Trigger, or beside the Input. */
const placementOf = (host: Element) =>
  host.closest(ITEM) ? 'item' : host.closest(`${ROOT}-trigger`) ? 'trigger' : 'outside'

const regionHooks = (placed: boolean): PartHooks => ({
  options: (host) => ({
    region: itemRegion(host),
    ...(placed ? { placement: placementOf(host) } : {}),
  }),
})

type View = { state: PhoneInputView; options: Props }

const started = new WeakSet<Element>()

/** The number's `<input>` starts with the text the controller formats, which it writes from then on. */
const control: PartHooks = {
  attrs(attrs, instance, target) {
    if (!started.has(target)) {
      started.add(target)
      const { state, options } = instance as unknown as View
      ;(target as HTMLInputElement).value = phoneInputModel(state, options as never).text
    }
    return attrs
  },
}

const parts = definePopup(phoneInputPrimitive, phoneInputTags, {
  formAssociated: true,
  form: phoneForm,
  parts: {
    root: formattedRoot,
    input: comboboxInput(ROOT, ROOT),
    control,
    status: liveHooks,
    empty: emptyHooks,
    item: itemHooks,
    itemIndicator: indicatorHooks(ITEM),
    list: filteredList(ITEM, `${ROOT}-group`, true),
    group: groupHooks(`${ROOT}-group-label`),
    value: {
      ...fallbackText((view, host) => {
        const { state, options } = view as unknown as View
        const placeholder =
          (host as Props).placeholder ?? host.getAttribute('placeholder') ?? undefined
        const shown = phoneInputValueState(state, options as never, { placeholder })
        return shown.name ?? shown.placeholder ?? ''
      }),
    },
    flag: {
      ...regionHooks(false),
      ...fallbackText((view, host) => {
        const { state, options } = view as unknown as View
        return phoneInputFlagState(state, options as never, { region: itemRegion(host) }).flag ?? ''
      }),
    },
    callingCode: {
      ...regionHooks(true),
      ...fallbackText((view, host) => {
        const { state, options } = view as unknown as View
        return phoneInputCallingCodeState(state, options as never, {
          region: itemRegion(host),
          placement: placementOf(host),
        }).text
      }),
    },
  },
})

/**
 * A phone number input with a country picker: `<hamur-phone-input>` around
 * `<hamur-phone-input-trigger>` (your `<button>`), `<hamur-phone-input-control>` (your `<input>`)
 * and the popup parts of a Combobox, whose `<hamur-phone-input-input>` is the Search. The root is
 * the form control: it submits the number in E.164 under its `name`, and the region under
 * `countryName`.
 */
export const PhoneInput = {
  Root: parts.Root,
  Trigger: parts.Trigger,
  Value: parts.Value,
  Flag: parts.Flag,
  CallingCode: parts.CallingCode,
  Icon: parts.Icon,
  Input: parts.Control,
  Portal: parts.Portal,
  Positioner: parts.Positioner,
  Popup: parts.Popup,
  Search: parts.Input,
  List: parts.List,
  Group: parts.Group,
  GroupLabel: parts.GroupLabel,
  Separator: parts.Separator,
  Item: parts.Item,
  ItemIndicator: parts.ItemIndicator,
  Empty: parts.Empty,
  Status: parts.Status,
  format: formatPhoneInput,
  parse: parsePhoneInput,
  getCountries: getPhoneInputCountries,
}
