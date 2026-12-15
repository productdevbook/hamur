'use client'
import * as React from 'react'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { optionKeys } from '@hamur/ui-core/primitive/index'
import type {
  PhoneInputChangeEventReason,
  PhoneInputCountryChangeEventReason,
  PhoneInputCountryNameGetter,
  PhoneInputFormat,
  PhoneInputInvalidEventReason,
  PhoneInputMetadata,
  PhoneInputNumberDetails,
} from '@hamur/ui-core'
import { phoneInputPrimitive, phoneInputTags } from '@hamur/ui-dom/phone-input'
import type { PhoneInputMetadataLoader } from '@hamur/ui-dom/phone-input'
import type { FieldRootState } from '../../field/root/FieldRoot'
import type { BaseUIComponentProps } from '../../internals/types'
import type {
  BaseUIChangeEventDetails,
  BaseUIGenericEventDetails,
} from '../../internals/createBaseUIEventDetails'
import { usePart } from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import { formControl } from '../../internals/primitive-form'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext'
import { LabelableProvider } from '../../internals/labelable-provider/LabelableProvider'
import { NOOP } from '../../internals/noop'

type Props = Record<string, any>

const OPTIONS = new Set(optionKeys(phoneInputPrimitive).filter((key) => key !== 'id'))
const ElementProps = React.createContext<Props>({})

function HiddenInputs(props: { instance: AnyInstance; inputRef: Props['ref'] }) {
  const { validation } = useFieldRootContext()
  const ref = useMergedRefs(props.inputRef, validation.inputRef)
  return (
    <React.Fragment>
      {usePart(props.instance, 'valueInput', { ref, onChange: NOOP }, 'input')}
      {usePart(props.instance, 'countryInput', {}, 'input')}
    </React.Fragment>
  )
}

function RootElement(props: { instance: AnyInstance; own: Props; children: React.ReactNode }) {
  const { instance, own, children } = props
  const { inputRef, ...rest } = own
  return usePart(
    instance,
    'root',
    {
      ...rest,
      children: (
        <React.Fragment>
          {children}
          <HiddenInputs instance={instance} inputRef={inputRef} />
        </React.Fragment>
      ),
    },
    'div',
  )
}

/** The Root's Field side (`formControl`) on the group element the popup root does not render. */
const phoneInputRoot: RootCapability = (instance, options, props) => {
  const element = React.useContext(ElementProps)
  const form = formControl(instance, options, element)
  return {
    props: {
      children: (
        <RootElement instance={instance} own={{ ...form.props, inputRef: element.inputRef }}>
          {props.children as React.ReactNode}
        </RootElement>
      ),
    },
    commit: form.commit,
    deps: form.deps,
  }
}

export const parts = anchoredPopupParts(
  phoneInputPrimitive,
  phoneInputTags,
  'PhoneInput',
  phoneInputRoot,
)
const Root = parts.Root as unknown as React.FC<Props>

/**
 * Groups all parts of the phone input: the country picker and the number.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Phone Input](https://base-ui.com/react/components/phone-input)
 */
export const PhoneInputRoot = function PhoneInputRoot(props: PhoneInputRoot.Props) {
  const { children, ...all } = props as Props
  const { registerControlId } = useLabelableContext()
  const [, renderAgain] = React.useReducer((count: number) => count + 1, 0)
  const options: Props = {}
  const element: Props = {}
  for (const [key, value] of Object.entries(all)) {
    ;(OPTIONS.has(key) ? options : element)[key] = value
  }
  const onValueChange: PhoneInputRoot.Props['onValueChange'] = (value, details) => {
    renderAgain()
    props.onValueChange?.(value, details)
  }
  const root = (
    <ElementProps.Provider value={element}>
      <Root
        {...options}
        onValueChange={onValueChange}
        hasValueChangeHandler={props.onValueChange !== undefined}
      >
        {children}
      </Root>
    </ElementProps.Provider>
  )
  return registerControlId === NOOP ? <LabelableProvider>{root}</LabelableProvider> : root
} as unknown as React.ForwardRefExoticComponent<
  Omit<PhoneInputRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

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

export interface PhoneInputRootProps extends Omit<
  BaseUIComponentProps<'div', PhoneInputRootState>,
  'onChange' | 'defaultValue'
> {
  /**
   * The number in E.164 (`+905321234567`), or `''`. Use when controlled.
   */
  value?: string | undefined
  /**
   * The number when the component is initially rendered.
   * To render a controlled phone input, use the `value` prop instead.
   * @default ''
   */
  defaultValue?: string | undefined
  /**
   * Callback fired when the number changes.
   */
  onValueChange?:
    | ((value: string, eventDetails: PhoneInputRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Callback fired when typed, pasted or dropped text is rejected.
   */
  onValueInvalid?:
    | ((value: string, eventDetails: PhoneInputRoot.InvalidEventDetails) => void)
    | undefined
  /**
   * The region of the number (`'TR'`), or `null`. Use when controlled.
   */
  country?: string | null | undefined
  /**
   * The region when the component is initially rendered.
   * @default null
   */
  defaultCountry?: string | null | undefined
  /**
   * Callback fired when the region changes: a pick, a typed or pasted calling code, or a value.
   */
  onCountryChange?:
    | ((country: string | null, eventDetails: PhoneInputRoot.CountryChangeEventDetails) => void)
    | undefined
  /**
   * The numbering data: regions by code, from `@hamur/phone-data` or a merge of its modules.
   */
  metadata: PhoneInputMetadata
  /**
   * Returns the group of a calling code `metadata` lacks, or a promise of it.
   */
  loadMetadata?: PhoneInputMetadataLoader | undefined
  /**
   * The regions offered, in order. Defaults to every region of `metadata`, sorted by name.
   */
  countries?: readonly string[] | undefined
  /**
   * How the Input shows a number typed without `+`: grouped without the trunk prefix, or in the
   * region's national format.
   * @default 'international'
   */
  format?: PhoneInputFormat | undefined
  /**
   * The locale of the country names and the search.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * A region's name in `locale`. Defaults to `Intl.DisplayNames`.
   */
  getCountryName?: PhoneInputCountryNameGetter | undefined
  /**
   * Normalizes every incoming text before it is read.
   */
  normalizeValue?: ((text: string) => string) | undefined
  /**
   * Identifies the number when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the region when a form is submitted, in a second hidden input.
   */
  countryName?: string | undefined
  /**
   * The `id` of the `form` element the hidden inputs belong to.
   */
  form?: string | undefined
  /**
   * Whether the user must enter a number before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the number or the country.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * A ref to the hidden input that holds the number.
   */
  inputRef?: React.Ref<HTMLInputElement> | undefined
}

export type PhoneInputRootChangeEventReason = PhoneInputChangeEventReason
export type PhoneInputRootChangeEventDetails =
  BaseUIChangeEventDetails<PhoneInputRoot.ChangeEventReason> & PhoneInputNumberDetails
export type PhoneInputRootCountryChangeEventReason = PhoneInputCountryChangeEventReason
export type PhoneInputRootCountryChangeEventDetails =
  BaseUIChangeEventDetails<PhoneInputRoot.CountryChangeEventReason>
export type PhoneInputRootInvalidEventReason = PhoneInputInvalidEventReason
export type PhoneInputRootInvalidEventDetails =
  BaseUIGenericEventDetails<PhoneInputRoot.InvalidEventReason>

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
