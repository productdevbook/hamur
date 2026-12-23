import {
  forwardClickToInput,
  getHiddenInputChangeEvent,
  getHiddenInputStyle,
  handleHiddenInputClick,
  handleHiddenInputInvalid,
} from './checked-control'
import type { ChangeAction } from './action'
import { createChangeEventDetails, dispatchClickWithModifiers, REASONS } from './events'
import type { ChangeEventDetails } from './events'
import { defineOptions, definePrimitive, fieldControl, hiddenInput, opt } from './primitive'
import type { ChangeDetails, FieldState, ResolvedOptions } from './primitive'
import type { Props, StateAttributesMapping } from './props'
import type { PartTree } from './primitive'

export interface SwitchState {
  checked: boolean
  disabled: boolean
  readOnly: boolean
  required: boolean
}

/** The state `checkedChangeAction` adds (decision 210). */
export interface SwitchActionState {
  /** Whether a `checkedChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last run failed, until the next change starts. */
  actionError: unknown
}

export interface SwitchOptions extends SwitchState {
  id: string | undefined
  inputId: string | undefined
  name: string | undefined
  form: string | undefined
  value: string | undefined
  labelledBy: string | undefined
  getInput(): HTMLInputElement | null
  getRoot(): HTMLElement | null
  onCheckedChange?:
    | ((checked: boolean, details: ChangeEventDetails<typeof REASONS.none>) => void)
    | undefined
  /** Commits an uncontrolled change. */
  setChecked(checked: boolean): void
  setFocused?(focused: boolean): void
  /** Frameworks without controlled inputs restore the DOM from state here. */
  onInputChanged?(input: HTMLInputElement): void
  /** Runs on blur of an enabled switch that has its hidden input. */
  onBlur?(input: HTMLInputElement): void
}

export const switchStateAttributes: StateAttributesMapping<SwitchState> = {
  checked: (value): Record<string, string> =>
    value ? { 'data-checked': '' } : { 'data-unchecked': '' },
}

export function getSwitchRootProps(options: SwitchOptions): Props {
  const { checked, disabled, readOnly, required, id, labelledBy } = options
  return {
    id,
    role: 'switch',
    'aria-checked': checked,
    'aria-readonly': readOnly || undefined,
    'aria-required': required || undefined,
    'aria-labelledby': labelledBy,
    onFocus() {
      options.setFocused?.(true)
    },
    onBlur() {
      const input = options.getInput()
      if (input && !disabled) {
        options.onBlur?.(input)
      }
    },
    onClick(event: any) {
      forwardClickToInput({ readOnly, disabled, getInput: options.getInput }, event)
    },
  }
}

export function getSwitchInputProps(options: SwitchOptions): Props {
  const { checked, disabled, required, name, form, value, inputId, readOnly } = options
  return {
    checked,
    disabled,
    form,
    id: inputId,
    name,
    required,
    style: getHiddenInputStyle(name),
    tabIndex: -1,
    type: 'checkbox',
    'aria-hidden': true,
    onInvalid: handleHiddenInputInvalid,
    onChange(event: any) {
      const native = getHiddenInputChangeEvent(event)
      if (native.defaultPrevented) {
        return
      }
      if (readOnly) {
        event.preventDefault()
        options.onInputChanged?.(event.currentTarget)
        return
      }
      const next = event.currentTarget.checked as boolean
      const details = createChangeEventDetails(REASONS.none, native)
      options.onCheckedChange?.(next, details)
      if (!details.isCanceled) {
        options.setChecked(next)
      }
      options.onInputChanged?.(event.currentTarget)
    },
    onClick: handleHiddenInputClick,
    onFocus() {
      options.getRoot()?.focus()
    },
    ...(value !== undefined ? { value } : {}),
  }
}
// The other adapters reach this module's helpers through the core barrel; the annotations keep
// the kernel out of their bundles until they move to the primitive.
const switchOptions = /* @__PURE__ */ defineOptions({
  id: /* @__PURE__ */ opt.id({
    doc: 'The id of the hidden input element. When `nativeButton` is `true`, the id is applied to the root element.',
  }),
  checked: /* @__PURE__ */ opt.action(
    /* @__PURE__ */ opt.boolean({
      controlled: true,
      default: false,
      reasons: [REASONS.none],
      doc: 'Whether the switch is currently active.',
    }),
  ),
  checkedChangeAction: /* @__PURE__ */ opt.value<
    ChangeAction<boolean, ChangeDetails<typeof REASONS.none>>
  >({
    action: true,
    doc: 'An async function run after `onCheckedChange` with the new value and its details, which carry a `signal`. While its promise is pending, the switch shows the new value and its parts have `data-pending`; when it rejects, the switch shows the last confirmed value again.',
  }),
  onActionError: /* @__PURE__ */ opt.value<
    (error: unknown, details: ChangeDetails<typeof REASONS.none>) => void
  >({
    doc: 'Called with the reason when `checkedChangeAction` fails. Without it, the error is reported with `reportError`.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  form: /* @__PURE__ */ opt.string({ doc: 'Identifies the form that owns the hidden input.' }),
  readOnly: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user should be unable to activate or deactivate the switch.',
  }),
  required: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user must activate the switch before submitting a form.',
  }),
  value: /* @__PURE__ */ opt.string({
    doc: 'The value submitted with the form when the switch is on.',
  }),
  uncheckedValue: /* @__PURE__ */ opt.string({
    doc: 'The value submitted with the form when the switch is off.',
  }),
  nativeButton: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
  }),
})

export interface SwitchView {
  readonly checked: boolean
  readonly pending?: boolean
  readonly actionError?: unknown
  readonly field: FieldState
  readonly inputElement: HTMLInputElement | undefined
}
export type SwitchFlags = ResolvedOptions<typeof switchOptions>

const isDisabled = (state: SwitchView, options: SwitchFlags) =>
  options.disabled || state.field.disabled
const present = (on: boolean) => (on ? '' : undefined)
const styleHooks = {
  'data-checked': (state: SwitchView) => present(state.checked),
  'data-unchecked': (state: SwitchView) => present(!state.checked),
  'data-disabled': (state: SwitchView, options: SwitchFlags) => present(isDisabled(state, options)),
  'data-readonly': (_: SwitchView, options: SwitchFlags) => present(options.readOnly),
  'data-required': (_: SwitchView, options: SwitchFlags) => present(options.required),
  'data-pending': (state: SwitchView) => present(state.pending === true),
}
const partState = (state: SwitchView, options: SwitchFlags) => ({
  checked: state.checked,
  disabled: isDisabled(state, options),
  readOnly: options.readOnly,
  required: options.required,
  pending: state.pending === true,
  actionError: state.actionError,
})

/**
 * Switch as a primitive (01 · The primitive): the parts of every package render its slots. The
 * hidden input and the Field come from the `hiddenInput` and `fieldControl` behaviors, which each
 * renderer implements once; the root forwards its press to the input, whose `change` commits.
 */
export const switchPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'switch',
  options: switchOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      input: 'input',
      parts: ['thumb'],
      formReset: true,
      value: (state: SwitchView) => state.checked,
      labelable: (options: SwitchFlags) => (options.nativeButton ? 'root' : 'input'),
    }),
    /* @__PURE__ */ hiddenInput({
      type: 'checkbox',
      key: 'checked',
      checked: (state: SwitchView) => state.checked,
      name: (state: SwitchView, options: SwitchFlags) => state.field.name ?? options.name,
      value: (_: SwitchView, options: SwitchFlags) => options.value,
      uncheckedValue: (_: SwitchView, options: SwitchFlags) => options.uncheckedValue,
      readOnly: (options: SwitchFlags) => options.readOnly,
    }),
  ],
  api: (context) => ({
    toggle: (event?: Event) =>
      context.change('checked', !context.state.checked, { reason: REASONS.none, event }),
  }),
  agent: { actions: ['checked'] },
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'switch',
        'aria-checked': (state) => String(state.checked),
        'aria-readonly': (_, options) => (options.readOnly ? 'true' : undefined),
        'aria-required': (_, options) => (options.required ? 'true' : undefined),
        'aria-disabled': (state, options) =>
          !options.nativeButton && isDisabled(state, options) ? 'true' : undefined,
        tabindex: (state, options) =>
          !options.nativeButton && isDisabled(state, options) ? '-1' : '0',
        type: (_, options) => (options.nativeButton ? 'button' : undefined),
        disabled: (state, options) => present(options.nativeButton && isDisabled(state, options)),
        ...styleHooks,
      },
      on: {
        pointerdown(event, { state, options }) {
          if (isDisabled(state, options)) event.preventDefault()
        },
      },
      press({ state, options }, event) {
        const disabled = isDisabled(state, options)
        if (disabled || options.readOnly) {
          if (disabled) event.preventDefault()
          return
        }
        // The input dispatches `change`; a wrapping label must not activate it a second time.
        event.preventDefault()
        if (state.inputElement) {
          dispatchClickWithModifiers(state.inputElement, event as MouseEvent)
        }
      },
      state: partState,
    }),
    thumb: slot({ attrs: styleHooks, state: partState }),
    input: slot({
      attrs: {
        disabled: (state, options) => present(isDisabled(state, options)),
        required: (_, options) => present(options.required),
        form: (_, options) => options.form,
      },
    }),
    uncheckedInput: slot({
      attrs: {
        disabled: (state, options) => present(isDisabled(state, options)),
        form: (_, options) => options.form,
      },
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`); the inputs are the renderer's. */
export const switchTags = { root: 'span', thumb: 'span' } as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const switchDocs = {
  component: 'Switch',
  source: 'packages/ui-core/src/switch.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'SwitchRoot',
      description:
        'Represents the switch itself.\nRenders a `<span>` element and a hidden `<input>` beside.',
      options: true,
      attributes: {
        'data-checked': 'Present when the switch is checked.',
        'data-unchecked': 'Present when the switch is not checked.',
        'data-disabled': 'Present when the switch is disabled.',
        'data-readonly': 'Present when the switch is readonly.',
        'data-required': 'Present when the switch is required.',
        'data-valid': 'Present when the switch is in a valid state (when wrapped in Field.Root).',
        'data-invalid':
          'Present when the switch is in an invalid state (when wrapped in Field.Root).',
        'data-touched': 'Present when the switch has been touched (when wrapped in Field.Root).',
        'data-dirty': "Present when the switch's value has changed (when wrapped in Field.Root).",
        'data-filled': 'Present when the switch is active (when wrapped in Field.Root).',
        'data-focused': 'Present when the switch is focused (when wrapped in Field.Root).',
        'data-pending': 'Present while a `checkedChangeAction` run is pending or waiting.',
      },
      props: {
        defaultChecked: {
          description:
            'Whether the switch is initially active.\n\nTo render a controlled switch, use the `checked` prop instead.',
        },
        checked: {
          description:
            'Whether the switch is currently active.\n\nTo render an uncontrolled switch, use the `defaultChecked` prop instead.',
        },
        onCheckedChange: {
          description: 'Event handler called when the switch is activated or deactivated.',
        },
        value: {
          description:
            'The value submitted with the form when the switch is on.\nBy default, switch submits the "on" value, matching native checkbox behavior.',
        },
        form: {
          description:
            'Identifies the form that owns the hidden input.\nUseful when the switch is rendered outside the form.',
        },
        nativeButton: {
          description:
            'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `true` if the rendered element is a native button.',
        },
        uncheckedValue: {
          description:
            'The value submitted with the form when the switch is off.\nBy default, unchecked switches do not submit any value, matching native checkbox behavior.',
        },
        inputRef: {
          type: 'React.Ref<HTMLInputElement>',
          default: null,
          required: false,
          description: 'A ref to access the hidden `<input>` element.',
        },
        id: {
          description:
            'The id of the hidden input element.\n\nWhen `nativeButton` is `true`, the id is applied to the root element.',
        },
      },
    },
    Thumb: {
      slot: 'thumb',
      export: 'SwitchThumb',
      description:
        'The movable part of the switch that indicates whether the switch is on or off.\nRenders a `<span>`.',
      attributes: {
        'data-checked': 'Present when the switch is checked.',
        'data-unchecked': 'Present when the switch is not checked.',
        'data-disabled': 'Present when the switch is disabled.',
        'data-readonly': 'Present when the switch is readonly.',
        'data-required': 'Present when the switch is required.',
        'data-valid': 'Present when the switch is in a valid state (when wrapped in Field.Root).',
        'data-invalid':
          'Present when the switch is in an invalid state (when wrapped in Field.Root).',
        'data-touched': 'Present when the switch has been touched (when wrapped in Field.Root).',
        'data-dirty': "Present when the switch's value has changed (when wrapped in Field.Root).",
        'data-filled': 'Present when the switch is active (when wrapped in Field.Root).',
        'data-focused': 'Present when the switch is focused (when wrapped in Field.Root).',
        'data-pending': 'Present while a `checkedChangeAction` run is pending or waiting.',
      },
    },
  },
}

export const switchTree: PartTree = {
  component: 'Switch',
  root: { part: 'Root', options: true, children: [{ part: 'Thumb' }] },
}
