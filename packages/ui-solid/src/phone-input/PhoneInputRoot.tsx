import { createComponent, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { optionKeys } from '@hamur/ui-core/primitive/index'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type {
  FieldRootState,
  PhoneInputChangeEventDetails,
  PhoneInputChangeEventReason,
  PhoneInputCountryChangeEventDetails,
  PhoneInputCountryChangeEventReason,
  PhoneInputCountryNameGetter,
  PhoneInputFormat,
  PhoneInputInvalidEventDetails,
  PhoneInputInvalidEventReason,
  PhoneInputMetadata,
} from '@hamur/ui-core'
import { phoneInputPrimitive, phoneInputTags } from '@hamur/ui-dom/phone-input'
import type { PhoneInputMetadataLoader } from '@hamur/ui-dom/phone-input'
import type { PartProps } from '../internals/Element'
import { LabelableRootContext, useLabelableContext } from '../internals/field'
import { createLabelable } from '../internals/labelable'
import { usePart } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { insideControl } from '../internals/primitive-form'
import { anchoredPopupParts } from '../internals/primitive-popup-anchored'
import type { RefInput } from '../internals/refs'
import { SlotPart } from '../internals/slotPart'

const OPTIONS = optionKeys(phoneInputPrimitive).filter((key) => key !== 'id')
const control = insideControl('valueInput')

function RootElement(props: { instance: AnyInstance; props: Record<string, any> }): JSX.Element {
  return usePart(
    props.instance,
    'root',
    merge(props.props, {
      get children() {
        return [
          props.props.children,
          createComponent(SlotPart, {
            instance: props.instance,
            slot: 'countryInput',
            tag: 'input',
          }),
        ]
      },
    }) as never,
    phoneInputTags.root,
  )
}

/** The Root's Field side on its group element, which the popup root does not render. */
const phoneInputRoot: RootCapability = (instance, options) => {
  const form = control(instance, options, omit(options, ...OPTIONS))
  return {
    props: {
      get children() {
        return createComponent(RootElement, { instance, props: form.props })
      },
    },
  }
}

export const parts = anchoredPopupParts(
  phoneInputPrimitive,
  phoneInputTags,
  'PhoneInput',
  undefined,
  phoneInputRoot,
  (props: Record<string, any>) => () => ({
    hasValueChangeHandler: props.onValueChange !== undefined,
  }),
)

/**
 * Groups all parts of the phone input: the country picker and the number.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Phone Input](https://base-ui.com/react/components/phone-input)
 */
export function PhoneInputRoot(props: PhoneInputRootProps): JSX.Element {
  const content = () => createComponent(parts.Root, props as never)
  if (useLabelableContext().provided) return content()
  return createComponent(LabelableRootContext, {
    value: createLabelable(),
    get children() {
      return content()
    },
  })
}

export interface PhoneInputRootState extends FieldRootState {
  /** The number in E.164 (`+905321234567`), or `''`. */
  value: string
  /** The region of the number, or `null`. */
  country: string | null
  /** The text the Input shows. */
  formattedValue: string
  /** Whether the number has a possible length for its region. */
  possible: boolean
  /** Whether there is no number. */
  empty: boolean
  readOnly: boolean
  required: boolean
}

export type PhoneInputRootChangeEventReason = PhoneInputChangeEventReason
export type PhoneInputRootChangeEventDetails = PhoneInputChangeEventDetails
export type PhoneInputRootCountryChangeEventReason = PhoneInputCountryChangeEventReason
export type PhoneInputRootCountryChangeEventDetails = PhoneInputCountryChangeEventDetails
export type PhoneInputRootInvalidEventReason = PhoneInputInvalidEventReason
export type PhoneInputRootInvalidEventDetails = PhoneInputInvalidEventDetails

export interface PhoneInputRootProps
  extends
    PartProps<PhoneInputRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'defaultValue' | 'value'
    > {
  children?: JSX.Element
  /** The number in E.164 (`+905321234567`), or `''`. Use when controlled. */
  value?: string | undefined
  /**
   * The number when the component is initially rendered.
   * To render a controlled phone input, use the `value` prop instead.
   */
  defaultValue?: string | undefined
  /** Callback fired when the number changes. */
  onValueChange?:
    | ((value: string, eventDetails: PhoneInputRootChangeEventDetails) => void)
    | undefined
  /** Callback fired when typed, pasted or dropped text is rejected. */
  onValueInvalid?:
    | ((value: string, eventDetails: PhoneInputRootInvalidEventDetails) => void)
    | undefined
  /** The region of the number (`'TR'`), or `null`. Use when controlled. */
  country?: string | null | undefined
  /** The region when the component is initially rendered. */
  defaultCountry?: string | null | undefined
  /** Callback fired when the region changes: a pick, a typed or pasted calling code, or a value. */
  onCountryChange?:
    | ((country: string | null, eventDetails: PhoneInputRootCountryChangeEventDetails) => void)
    | undefined
  /** The numbering data: regions by code, from `@hamur/phone-data` or a merge of its modules. */
  metadata: PhoneInputMetadata
  /** Returns the group of a calling code `metadata` lacks, or a promise of it. */
  loadMetadata?: PhoneInputMetadataLoader | undefined
  /** The regions offered, in order. Defaults to every region of `metadata`, sorted by name. */
  countries?: readonly string[] | undefined
  /**
   * How the Input shows a number typed without `+`: grouped without the trunk prefix, or in the
   * region's national format.
   */
  format?: PhoneInputFormat | undefined
  /** The locale of the country names and the search. */
  locale?: Intl.LocalesArgument | undefined
  /** A region's name in `locale`. Defaults to `Intl.DisplayNames`. */
  getCountryName?: PhoneInputCountryNameGetter | undefined
  /** Normalizes every incoming text before it is read. */
  normalizeValue?: ((text: string) => string) | undefined
  /** Identifies the number when a form is submitted. */
  name?: string | undefined
  /** Identifies the region when a form is submitted, in a second hidden input. */
  countryName?: string | undefined
  /** The `id` of the `form` element the hidden inputs belong to. */
  form?: string | undefined
  /** Whether the user must enter a number before submitting a form. */
  required?: boolean | undefined
  /** Whether the component should ignore user interaction. */
  disabled?: boolean | undefined
  /** Whether the user should be unable to change the number or the country. */
  readOnly?: boolean | undefined
  /** A ref to the hidden input that holds the number. */
  inputRef?: RefInput<HTMLInputElement> | undefined
  ref?: RefInput<HTMLDivElement> | undefined
}

export namespace PhoneInputRoot {
  export type State = PhoneInputRootState
  export type Props = PhoneInputRootProps
  export type ChangeEventReason = PhoneInputRootChangeEventReason
  export type ChangeEventDetails = PhoneInputRootChangeEventDetails
  export type CountryChangeEventReason = PhoneInputRootCountryChangeEventReason
  export type CountryChangeEventDetails = PhoneInputRootCountryChangeEventDetails
  export type InvalidEventReason = PhoneInputRootInvalidEventReason
  export type InvalidEventDetails = PhoneInputRootInvalidEventDetails
}
