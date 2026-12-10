import type {
  SearchFieldChangeEventDetails,
  SearchFieldChangeReason,
  SearchFieldLabels,
  SearchFieldSearchEventDetails,
} from '@hamur/ui-core'
import {
  searchFieldInputPrimitive,
  searchFieldInputTags,
  searchFieldPrimitive,
  searchFieldTags,
} from '@hamur/ui-dom/search-field'
import { provideLabelable, useFieldContext, useLabelableContext } from '../internals'
import { createParts, injectInstance } from '../primitive'
import type { RootCapability } from '../primitive'
import { heldValue, namedButtonLife, nativeFormControl } from '../primitive-form'

export interface SearchFieldRootState {
  /** Whether the field has a value. It waits for the end of an IME composition. */
  filled: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the user should be unable to change the value. */
  readOnly: boolean
  /** Whether the application is loading results. */
  loading: boolean
}

export interface SearchFieldInputState {
  disabled: boolean
  touched: boolean
  dirty: boolean
  valid: boolean | null
  filled: boolean
  focused: boolean
  /** Whether the user should be unable to change the value. */
  readOnly: boolean
  /** Whether the application is loading results. */
  loading: boolean
}

export interface SearchFieldClearState {
  /** Whether the clear button is shown: the field has something to clear and is not read-only. */
  visible: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the application is loading results. */
  loading: boolean
}

export interface SearchFieldIconState {
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the application is loading results. */
  loading: boolean
}

export type SearchFieldRootLabels = SearchFieldLabels
export type SearchFieldRootChangeEventReason = SearchFieldChangeReason
export type SearchFieldRootChangeEventDetails = SearchFieldChangeEventDetails
export type SearchFieldRootSearchEventReason = SearchFieldSearchEventDetails['reason']
export type SearchFieldRootSearchEventDetails = SearchFieldSearchEventDetails

export const SearchFieldRootDataAttributes = {
  /** Present when the field has a value. */
  filled: 'data-filled',
  /** Present when the search field is disabled. */
  disabled: 'data-disabled',
  /** Present when the search field is read-only. */
  readonly: 'data-readonly',
  /** Present while the application is loading results. */
  loading: 'data-loading',
} as const

export const SearchFieldInputDataAttributes = {
  /** Present when the input is disabled. */
  disabled: 'data-disabled',
  /** Present when the input is read-only. */
  readonly: 'data-readonly',
  /** Present while the application is loading results. */
  loading: 'data-loading',
  /** Present when the input is in a valid state (when wrapped in Field.Root). */
  valid: 'data-valid',
  /** Present when the input is in an invalid state (when wrapped in Field.Root). */
  invalid: 'data-invalid',
  /** Present when the input has been touched (when wrapped in Field.Root). */
  touched: 'data-touched',
  /** Present when the input's value has changed (when wrapped in Field.Root). */
  dirty: 'data-dirty',
  /** Present when the field has a value. */
  filled: 'data-filled',
  /** Present when the input is focused (when wrapped in Field.Root). */
  focused: 'data-focused',
} as const

export const SearchFieldClearDataAttributes = {
  /** Present while the clear button is shown. */
  visible: 'data-visible',
  /** Present when the clear button is disabled. */
  disabled: 'data-disabled',
  /** Present while the application is loading results. */
  loading: 'data-loading',
} as const

export const SearchFieldIconDataAttributes = {
  /** Present when the search field is disabled. */
  disabled: 'data-disabled',
  /** Present while the application is loading results. */
  loading: 'data-loading',
} as const

const held = heldValue()

/** Inside a Field the Field's labelable scope names the Input; a scope of our own would cut `Field.Label` off from it. */
const searchFieldRoot: RootCapability = {
  props: {},
  late: true,
  before(props, attrs, changes) {
    const field = useFieldContext()
    if (!useLabelableContext().provided) provideLabelable()
    const value = held.before(props, attrs, changes)
    return () => ({ ...value(), fieldDisabled: Boolean(field.disabled.value) })
  },
  setup(_instance, props, _attrs, _expose, sync) {
    held.sync(props, sync)
    return { attrs: (rest) => rest, after: () => [] }
  },
}

/** The value, disabled and read-only come from the Root and the Field. */
const searchFieldInput: RootCapability = {
  ...nativeFormControl,
  props: { autoFocus: Boolean },
  outside:
    'Base UI: SearchFieldRootContext is missing. SearchField parts must be placed within <SearchField.Root>.',
  before() {
    const root = injectInstance(searchFieldPrimitive)
    if (!root) throw new Error(searchFieldInput.outside)
    return () => ({ root })
  },
  setup(instance, props, attrs, expose, sync) {
    const control = nativeFormControl.setup(instance, props, attrs, expose, sync)
    return {
      ...control,
      attrs(rest) {
        const {
          value: _value,
          defaultValue: _defaultValue,
          onValueChange: _onValueChange,
          disabled: _disabled,
          readOnly: _readOnly,
          ...kept
        } = rest
        return control.attrs(props.autoFocus ? { ...kept, autoFocus: true } : kept)
      },
    }
  },
}

const rootParts = createParts(searchFieldPrimitive, searchFieldTags, searchFieldRoot, {
  clear: namedButtonLife('type', 'form'),
})
const inputParts = createParts(searchFieldInputPrimitive, searchFieldInputTags, searchFieldInput)

/**
 * Groups the search input, its clear button and its icon, and holds the value.
 * Renders a `<div>` element.
 */
export const SearchFieldRoot = rootParts.Root

/**
 * The search input, a native input that works with Field as `Input` does. Its value is the
 * Root's. Renders an `<input>` element.
 */
export const SearchFieldInput = inputParts.Root

/**
 * A button that clears the value, shown while there is something to clear. Renders a `<button>`
 * element.
 */
export const SearchFieldClear = rootParts.Clear

/**
 * A decorative search icon, always mounted and hidden from assistive technology.
 * Renders a `<span>` element.
 */
export const SearchFieldIcon = rootParts.Icon

export const SearchField = {
  Root: SearchFieldRoot,
  Input: SearchFieldInput,
  Clear: SearchFieldClear,
  Icon: SearchFieldIcon,
}
