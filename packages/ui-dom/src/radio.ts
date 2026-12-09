import type { PartTree } from '@hamur/ui-core/primitive/index'
import { forwardClickToInput } from '@hamur/ui-core'
import type { Props } from '@hamur/ui-core'
import {
  createChangeEventDetails,
  dispatchClickWithModifiers,
  REASONS,
} from '@hamur/ui-core/events'
import type { ChangeEventDetails } from '@hamur/ui-core/events'
import {
  definePrimitive,
  defineOptions,
  fieldControl,
  linked,
  getHiddenInputEvent,
  hiddenInput,
  opt,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Context,
  FieldState,
  Linked,
  PartContext,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { serializeValue } from '@hamur/ui-core/radio'
import { rovingFocusItem } from '@hamur/ui-core/roving-focus'
import type { RovingFocus } from '@hamur/ui-core/roving-focus'
import { createAnimationsFinished, getAnimationsBatched } from './popups/animations'
import { isRadioGroupDisabled } from './radio-group'
import type { RadioGroupApi, radioGroupPrimitive } from './radio-group'
import { ACTIVE_COMPOSITE_ITEM } from './popups/compositeRoot'
import { Frame, flushStyles } from './popups/timeout'

export interface RadioRootOptions {
  checked: boolean
  disabled: boolean
  readOnly: boolean
  /** The group is fully disabled, which takes its radios out of the tab order. */
  groupDisabled: boolean | undefined
  /** Whether the group got an arrow key since it last had focus (see `RadioGroup`). */
  touched: boolean
  /** Whether the radio sits in a RadioGroup. */
  grouped: boolean
  /** The id of the root element. */
  id: string | undefined
  labelledBy: string | undefined
  getInput(): HTMLInputElement | null
  setFieldFocused(focused: boolean): void
  /** Clears the group's arrow-key flag. */
  setTouched(touched: boolean): void
}

export function getRadioRootProps(options: RadioRootOptions): Props {
  const { checked, disabled, readOnly, groupDisabled, touched, grouped, id, labelledBy } = options
  return {
    role: 'radio',
    'aria-checked': checked,
    'aria-labelledby': labelledBy,
    [ACTIVE_COMPOSITE_ITEM]: checked ? '' : undefined,
    id,
    // Only a fully disabled group leaves the tab order. A single disabled radio
    // keeps the composite tab index.
    ...(groupDisabled && { tabIndex: -1 }),
    onKeyDown(event: any) {
      if (event.key === 'Enter') {
        // Radio only activates with Space. Preventing the keydown's default
        // stops the button handling from turning Enter into a click.
        event.preventDefault()
      }
    },
    onClick(event: any) {
      if (event.defaultPrevented) {
        return
      }
      forwardClickToInput({ readOnly, disabled, getInput: options.getInput }, event)
    },
    onFocus(event: any) {
      options.setFieldFocused(true)

      if (event.defaultPrevented || disabled || readOnly || !touched) {
        return
      }

      // Arrow keys moved focus here: select this radio.
      options.getInput()?.click()

      options.setTouched(false)
    },
    onBlur() {
      // A grouped radio's exit is cleared by the group's `contains`-guarded blur handler, so
      // radio-to-radio moves inside the group don't churn the focused state.
      if (!grouped) {
        options.setFieldFocused(false)
      }
    },
  }
}

/** What the renderer reads from the radio's RadioGroup, Field and Field.Item (`setParent`). */
export interface RadioParent {
  /** Whether a RadioGroup encloses the radio. */
  readonly grouped: boolean
  /** The group's value: the radio whose `value` it is is checked. */
  readonly checkedValue: unknown
  readonly disabled: boolean | undefined
  readonly readOnly: boolean | undefined
  readonly required: boolean | undefined
  /** The group's name and form, which the hidden input submits under. */
  readonly name: string | undefined
  readonly form: string | undefined
  /** Whether an arrow key moved focus in the group: the focused radio is then selected. */
  readonly touched: boolean
  /** The enclosing Field.Item's `disabled`. */
  readonly itemDisabled: boolean | undefined
  readonly setCheckedValue:
    | ((value: any, details: ChangeEventDetails<typeof REASONS.none>) => void)
    | undefined
  readonly setTouched: ((touched: boolean) => void) | undefined
  /** The Field's `setTouched`, called after a change the group did not cancel. */
  readonly setFieldTouched: ((touched: boolean) => void) | undefined
  /** The group's registry of the radios' inputs, which picks the one its `inputRef` gets. */
  readonly registerInputRef: ((input: HTMLInputElement | null) => unknown) | undefined
}

export const NO_RADIO_PARENT: RadioParent = {
  grouped: false,
  checkedValue: undefined,
  disabled: undefined,
  readOnly: undefined,
  required: undefined,
  name: undefined,
  form: undefined,
  touched: false,
  itemDisabled: undefined,
  setCheckedValue: undefined,
  setTouched: undefined,
  setFieldTouched: undefined,
  registerInputRef: undefined,
}

export interface RadioApi {
  /** Writes the renderer's group and Field values; equal values write nothing. */
  setParent(parent: RadioParent): void
  /** Links the enclosing RadioGroup's instance (`radioGroupPrimitive`), or none. */
  setGroup(group: AnyInstance | undefined): void
  /** The Indicator's element (its `bind`); returns the detach. */
  attachIndicator(element: Element): () => void
  /** The hidden input's registrations with the group and the Field (its `bind`). */
  attachInput(input: HTMLInputElement, part: PartContext): () => void
}

export type RadioTransitionStatus = 'starting' | 'ending' | undefined

const radioState = () => ({
  parent: NO_RADIO_PARENT,
  group: /* @__PURE__ */ linked<typeof radioGroupPrimitive>(),
  /** Whether the Indicator stays rendered after an uncheck, until its exit ends. */
  indicatorExiting: false,
  indicatorStatus: undefined as RadioTransitionStatus,
})

const radioOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<unknown>({
    doc: 'The unique identifying value of the radio in a group.',
  }),
  id: /* @__PURE__ */ opt.id({
    doc: 'The id of the hidden input element. When `nativeButton` is `true`, the id is applied to the root element.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    doc: 'Whether the component should ignore user interaction.',
  }),
  readOnly: /* @__PURE__ */ opt.boolean({
    doc: 'Whether the user should be unable to select the radio button.',
  }),
  required: /* @__PURE__ */ opt.boolean({
    doc: 'Whether the user must choose a value before submitting a form.',
  }),
  nativeButton: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
  }),
})

export interface RadioView {
  readonly parent: RadioParent
  readonly group: Linked<typeof radioGroupPrimitive> | undefined
  readonly tabStop: boolean
  readonly field: FieldState
  readonly inputElement: HTMLInputElement | undefined
  readonly controlElement: HTMLElement | undefined
  readonly indicatorExiting: boolean
  readonly indicatorStatus: RadioTransitionStatus
}
export type RadioFlags = ResolvedOptions<typeof radioOptions>

type GroupApi = RadioGroupApi & { readonly roving: RovingFocus }
const groupApis = new WeakMap<
  AnyInstance,
  Pick<RadioParent, 'setCheckedValue' | 'setTouched' | 'registerInputRef'>
>()
/** The group's api members a radio calls, stable per group instance. */
function groupCalls(instance: AnyInstance) {
  let calls = groupApis.get(instance)
  if (!calls) {
    const api = () => instance.api as unknown as GroupApi
    calls = {
      setCheckedValue: (value, details) => api().setValue(value, details),
      setTouched: (touched) => api().setTouched(touched),
      registerInputRef: (input) => api().registerInput(input),
    }
    groupApis.set(instance, calls)
  }
  return calls
}

/** The radio's group as `RadioParent`: the linked RadioGroup's, else what the renderer wrote. */
function parentOf(state: RadioView): RadioParent {
  const { group, parent } = state
  if (!group) return parent
  const { state: view, options } = group
  return {
    grouped: true,
    checkedValue: view.value,
    disabled: isRadioGroupDisabled(view, options),
    readOnly: options.readOnly,
    required: options.required,
    name: view.field.name ?? options.name,
    form: options.form,
    touched: view.touched,
    itemDisabled: parent.itemDisabled,
    setFieldTouched: parent.setFieldTouched,
    ...groupCalls(group.instance),
  }
}

const restorers = new WeakMap<HTMLInputElement, () => void>()
/** The inputs of a group's radios: unnamed ones share no native group the browser could uncheck. */
const groupInputs = new WeakMap<
  NonNullable<RadioParent['registerInputRef']>,
  Set<HTMLInputElement>
>()
/**
 * The browser checks a clicked radio and unchecks the others of its name: each puts back its own
 * `checked` from its state, so a change the radio's group does not apply (canceled, or controlled)
 * leaves them as they were, and a click later in the same task starts from the value set.
 */
function restoreRadios(input: HTMLInputElement, group?: RadioParent['registerInputRef']) {
  restorers.get(input)?.()
  if (group) for (const member of groupInputs.get(group) ?? []) restorers.get(member)?.()
  const { name, form } = input
  if (!name) return
  const root = input.getRootNode() as ParentNode
  for (const other of Array.from(root.querySelectorAll?.('input[type="radio"]') ?? [])) {
    const radio = other as HTMLInputElement
    if (radio !== input && radio.name === name && radio.form === form) restorers.get(radio)?.()
  }
}

/** Outside a group, only the radio with the empty value counts as checked. */
const isChecked = (state: RadioView, options: RadioFlags) =>
  parentOf(state).grouped ? parentOf(state).checkedValue === options.value : options.value === ''
const isDisabled = (state: RadioView, options: RadioFlags) =>
  Boolean(
    state.field.disabled ||
    parentOf(state).itemDisabled ||
    parentOf(state).disabled ||
    options.disabled,
  )
const isReadOnly = (state: RadioView, options: RadioFlags) =>
  Boolean(parentOf(state).readOnly || options.readOnly)
const isRequired = (state: RadioView, options: RadioFlags) =>
  Boolean(parentOf(state).required || options.required)
const isNative = (options: RadioFlags) => Boolean(options.nativeButton)
const on = (flag: boolean) => (flag ? '' : undefined)

const styleHooks = {
  'data-checked': (state: RadioView, options: RadioFlags) => on(isChecked(state, options)),
  'data-unchecked': (state: RadioView, options: RadioFlags) => on(!isChecked(state, options)),
  'data-disabled': (state: RadioView, options: RadioFlags) => on(isDisabled(state, options)),
  'data-readonly': (state: RadioView, options: RadioFlags) => on(isReadOnly(state, options)),
  'data-required': (state: RadioView, options: RadioFlags) => on(isRequired(state, options)),
}
const partState = (state: RadioView, options: RadioFlags) => ({
  checked: isChecked(state, options),
  disabled: isDisabled(state, options),
  readOnly: isReadOnly(state, options),
  required: isRequired(state, options),
})

interface RadioRuntime {
  readonly api: Omit<RadioApi, 'setParent' | 'setGroup'>
  destroy(): void
}

/**
 * The Indicator's enter and exit, as `useTransitionStatus` and `useOpenChangeComplete` did: once
 * the root is bound, a check mounts it with `starting` for a frame, an uncheck sets `ending` and
 * keeps it until its animations end, and a check during the exit keeps it and clears `ending` a
 * frame later. And the hidden input's registrations, kept current after each commit of the input.
 */
function createRadioRuntime(context: Context<any, any>): RadioRuntime {
  const { instance } = context
  const state = context.state as RadioView
  const options = context.options as RadioFlags
  const set = context.set as (key: string, value: unknown) => void
  const frame = new Frame()
  let indicator: Element | null = null
  const exit = createAnimationsFinished({
    getElement: () => indicator as HTMLElement | null,
    batch: getAnimationsBatched,
  })
  const settle = () =>
    instance.batch(() => {
      set('indicatorExiting', false)
      set('indicatorStatus', undefined)
    })
  let last: boolean | undefined
  const stop = instance.watch((tracker) => {
    const view = instance.view(tracker)
    const checked = isChecked(view.state as RadioView, view.options as RadioFlags)
    const was = last
    last = checked
    // Before the root is bound (the server, the first render) the Indicator is as it renders.
    if (was === undefined || was === checked || !state.controlElement) return
    if (checked) {
      if (state.indicatorExiting) {
        exit.cancel()
        set('indicatorExiting', false)
      } else {
        set('indicatorStatus', 'starting')
      }
      frame.request(() => {
        if (indicator) flushStyles(indicator)
        set('indicatorStatus', undefined)
      })
    } else {
      frame.cancel()
      if (!indicator) {
        set('indicatorStatus', undefined)
        return
      }
      instance.batch(() => {
        set('indicatorExiting', true)
        set('indicatorStatus', 'ending')
      })
      exit.run(settle)
    }
  })
  return {
    api: {
      attachIndicator(element) {
        indicator = element
        return () => {
          if (indicator !== element) return
          indicator = null
          if (state.indicatorExiting) {
            exit.cancel()
            settle()
          }
        }
      },
      attachInput(input, part) {
        let group: RadioParent['registerInputRef']
        let cleanups: unknown[] = []
        let checked: boolean | undefined
        let disabled: boolean | undefined
        const unregister = () => {
          if (group) groupInputs.get(group)?.delete(input)
          for (const cleanup of cleanups) if (typeof cleanup === 'function') cleanup()
          cleanups = []
        }
        const sync = () => {
          const parent = parentOf(state)
          const nextChecked = isChecked(state, options)
          const nextDisabled = isDisabled(state, options)
          // The group picks the checked input: a renderer that writes `checked` later is told first.
          input.checked = nextChecked
          if (parent.registerInputRef !== group) {
            unregister()
            group = parent.registerInputRef
            if (group) {
              let members = groupInputs.get(group)
              if (!members) groupInputs.set(group, (members = new Set()))
              members.add(input)
            }
            cleanups = [group?.(input)]
          } else if (nextChecked !== checked || nextDisabled !== disabled) {
            // A disabled, checked radio leaves the group's choice of input as it is.
            if (!(nextDisabled && nextChecked)) group?.(input)
          }
          checked = nextChecked
          disabled = nextDisabled
        }
        sync()
        const stopWatching = part.watchProps?.(sync)
        restorers.set(input, () => {
          input.checked = isChecked(state, options)
        })
        return () => {
          stopWatching?.()
          restorers.delete(input)
          unregister()
        }
      },
    },
    destroy() {
      stop()
      frame.cancel()
      exit.cancel()
    },
  }
}

// An instance destroyed and kept again in the same task (React's StrictMode, `<Activity>`) keeps
// its runtime, as Avatar's.
const runtimes = new WeakMap<AnyInstance, RadioRuntime>()
function release(instance: AnyInstance, runtime: RadioRuntime) {
  queueMicrotask(() => {
    if (runtimes.get(instance) !== runtime) return
    if (instance.destroyed) {
      runtimes.delete(instance)
      runtime.destroy()
    } else {
      instance.own(() => release(instance, runtime))
    }
  })
}

/**
 * Radio as a primitive (01 · The primitive): a root that is the radio and an Indicator shown while
 * it is checked. The enclosing RadioGroup, Field and Field.Item reach it through `setParent` (the
 * `radioParent` capability, which each renderer implements by reading its contexts); the hidden
 * input and the Field's label, description and focus come from the `hiddenInput` and
 * `fieldControl` behaviors, the group registering with the Field and owning its blur (`grouped`,
 * `groupBlur`), the hidden input registering with the Field's validation in a group (`registration`). The root forwards
 * its press to the input, whose `change` sets the group's value. The Indicator is a capability
 * slot: its enter and exit are the runtime's, not the binding's presence.
 */
export const radioPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'radio',
  options: radioOptions,
  uses: [
    { name: 'radioParent', capability: { name: 'radioParent', slots: ['indicator'] } },
    /* @__PURE__ */ rovingFocusItem({
      roving: (state: RadioView) =>
        state.group ? (state.group.instance.api as unknown as GroupApi).roving : undefined,
    }),
    /* @__PURE__ */ fieldControl({
      parts: ['indicator'],
      value: isChecked,
      labelable: (options: RadioFlags) => (options.nativeButton ? 'root' : 'input'),
      grouped: () => true,
      groupBlur: (state: RadioView) => parentOf(state).grouped,
      registration: (state: RadioView) =>
        parentOf(state).grouped ? { value: undefined } : undefined,
      disabled: (state: RadioView, options: RadioFlags) =>
        Boolean(parentOf(state).itemDisabled || parentOf(state).disabled || options.disabled),
    }),
    /* @__PURE__ */ hiddenInput({
      type: 'radio',
      name: (state: RadioView) => parentOf(state).name,
      value: (_: RadioView, options: RadioFlags) =>
        options.value === undefined ? undefined : serializeValue(options.value),
    }),
  ],
  state: radioState,
  api: (context): RadioApi => {
    const { instance } = context
    let runtime = runtimes.get(instance)
    if (!runtime) runtimes.set(instance, (runtime = createRadioRuntime(context)))
    const kept = runtime
    context.own(() => release(instance, kept))
    return {
      ...runtime.api,
      setGroup(group) {
        const current = context.state.group as Linked<typeof radioGroupPrimitive> | undefined
        if (current?.instance !== group) context.set('group', group as never)
      },
      setParent(parent) {
        const current = context.state.parent as unknown as Record<string, unknown>
        for (const name in parent) {
          if (!Object.is(current[name], parent[name as keyof RadioParent])) {
            context.set('parent', parent)
            return
          }
        }
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'radio',
        'aria-checked': (state, options) => String(isChecked(state, options)),
        [ACTIVE_COMPOSITE_ITEM]: (state, options) => on(isChecked(state, options)),
        // Only a fully disabled group leaves the tab order; inside one the composite's wins.
        tabindex: (state, options) => {
          if (parentOf(state).disabled) return '-1'
          // In a RadioGroup the group's roving focus gives the tab stop.
          if (state.group) return state.tabStop ? '0' : '-1'
          return !isNative(options) && isDisabled(state, options) ? '-1' : '0'
        },
        'aria-disabled': (state, options) =>
          !isNative(options) && isDisabled(state, options) ? 'true' : undefined,
        type: (_, options) => (isNative(options) ? 'button' : undefined),
        disabled: (state, options) => on(isNative(options) && isDisabled(state, options)),
        // The group's validation marks its radios invalid; a radio outside one never is.
        'aria-invalid': (state, options) =>
          parentOf(state).grouped &&
          state.field.valid === false &&
          !state.field.disabled &&
          !isDisabled(state, options)
            ? 'true'
            : undefined,
        ...styleHooks,
      },
      on: {
        pointerdown(event, { state, options }) {
          if (isDisabled(state, options)) event.preventDefault()
        },
        keydown(event) {
          // A radio activates with Space only.
          if (event.key === 'Enter') event.preventDefault()
        },
        focus(event, { state, options }) {
          const parent = parentOf(state)
          if (event.defaultPrevented || !parent.touched) return
          if (isDisabled(state, options) || isReadOnly(state, options)) return
          // An arrow key moved focus here: select this radio.
          state.inputElement?.click()
          parent.setTouched?.(false)
        },
      },
      press({ state, options }, event) {
        if (event.defaultPrevented) return
        if (isDisabled(state, options)) {
          event.preventDefault()
          return
        }
        if (isReadOnly(state, options)) return
        // The input dispatches `change`; a wrapping label must not activate it a second time.
        event.preventDefault()
        if (state.inputElement) {
          dispatchClickWithModifiers(state.inputElement, event as MouseEvent)
        }
      },
      state: partState,
    }),
    indicator: slot({
      props: {
        keepMounted: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether to keep the HTML element in the DOM when the radio button is inactive.',
        }),
      },
      attrs: {
        ...styleHooks,
        'data-starting-style': (state) => on(state.indicatorStatus === 'starting'),
        'data-ending-style': (state) => on(state.indicatorStatus === 'ending'),
      },
      present: (state, options, props) =>
        Boolean(props.keepMounted) || isChecked(state, options) || state.indicatorExiting,
      bind: (el, { api }) => api.attachIndicator(el),
      state: (state, options) => ({
        ...partState(state, options),
        transitionStatus: state.indicatorStatus,
      }),
    }),
    input: slot({
      attrs: {
        id: (state, options) => (isNative(options) ? undefined : state.field.controlId),
        form: (state) => parentOf(state).form,
        checked: (state, options) => on(isChecked(state, options)),
        disabled: (state, options) => on(isDisabled(state, options)),
        required: (state, options) => on(isRequired(state, options)),
        readonly: (state, options) => on(isReadOnly(state, options)),
      },
      on: {
        change(event, { el, state, options }) {
          const target = el as HTMLInputElement
          const native = getHiddenInputEvent(el, event)
          target.checked = isChecked(state, options)
          if (native.defaultPrevented) return
          if (isDisabled(state, options) || isReadOnly(state, options)) return
          if (options.value === undefined) return
          const details = createChangeEventDetails(REASONS.none, native)
          parentOf(state).setCheckedValue?.(options.value, details)
          if (!details.isCanceled) parentOf(state).setFieldTouched?.(true)
          // Again once a renderer has committed a controlled value it writes after the event.
          const group = parentOf(state).registerInputRef
          restoreRadios(target, group)
          queueMicrotask(() => restoreRadios(target, group))
        },
      },
      bind: (el, part) => part.api.attachInput(el as HTMLInputElement, part),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`); the input is the renderer's. */
export const radioTags = { root: 'span', indicator: 'span' } as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const radioDocs = {
  component: 'Radio',
  source: 'packages/ui-dom/src/radio.ts',
  parts: {
    Indicator: {
      slot: 'indicator',
      export: 'RadioIndicator',
      description: 'Indicates whether the radio button is selected.\nRenders a `<span>` element.',
      attributes: {
        'data-checked': 'Present when the radio is checked.',
        'data-unchecked': 'Present when the radio is not checked.',
        'data-disabled': 'Present when the radio is disabled.',
        'data-readonly': 'Present when the radio is readonly.',
        'data-required': 'Present when the radio is required.',
        'data-starting-style': 'Present when the radio indicator begins animating in.',
        'data-ending-style': 'Present when the radio indicator is animating out.',
        'data-valid': 'Present when the radio is in a valid state (when wrapped in Field.Root).',
        'data-invalid':
          'Present when the radio is in an invalid state (when wrapped in Field.Root).',
        'data-touched': 'Present when the radio has been touched (when wrapped in Field.Root).',
        'data-dirty': "Present when the radio's value has changed (when wrapped in Field.Root).",
        'data-filled': 'Present when the radio is checked (when wrapped in Field.Root).',
        'data-focused': 'Present when the radio is focused (when wrapped in Field.Root).',
      },
    },
    Root: {
      slot: 'root',
      export: 'RadioRoot',
      description:
        'Represents the radio button itself.\nRenders a `<span>` element and a hidden `<input>` beside.',
      options: true,
      attributes: {
        'data-checked': 'Present when the radio is checked.',
        'data-unchecked': 'Present when the radio is not checked.',
        'data-disabled': 'Present when the radio is disabled.',
        'data-readonly': 'Present when the radio is readonly.',
        'data-required': 'Present when the radio is required.',
        'data-valid': 'Present when the radio is in a valid state (when wrapped in Field.Root).',
        'data-invalid':
          'Present when the radio is in an invalid state (when wrapped in Field.Root).',
        'data-touched': 'Present when the radio has been touched (when wrapped in Field.Root).',
        'data-dirty': "Present when the radio's value has changed (when wrapped in Field.Root).",
        'data-filled': 'Present when the radio is checked (when wrapped in Field.Root).',
        'data-focused': 'Present when the radio is focused (when wrapped in Field.Root).',
      },
      internal: ['data-composite-item-active'],
      accepted: ['id'],
      props: {
        value: {
          type: 'TValue',
          required: true,
        },
        nativeButton: {
          description:
            'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `true` if the rendered element is a native button.',
        },
        inputRef: {
          type: 'React.Ref<HTMLInputElement>',
          default: null,
          required: false,
          description: 'A ref to access the hidden input element.',
        },
      },
      omit: ['id'],
    },
  },
}

export const radioTree: PartTree = {
  component: 'Radio',
  root: {
    part: 'Field.Root',
    when: 'field',
    children: [
      { part: 'Field.Label', children: ['Letter'] },
      {
        part: 'RadioGroup',
        keep: true,
        options: true,
        children: [
          {
            part: 'Root',
            props: { value: 'a' },
            bind: {
              disabled: 'disabled',
              readOnly: 'readOnly',
              required: 'required',
              nativeButton: 'nativeButton',
            },
            render: { element: 'button', props: { type: 'button' }, when: 'nativeButton' },
            children: [{ part: 'Indicator', bind: { keepMounted: 'keepMounted' } }],
          },
          {
            part: 'Root',
            props: { value: 'b' },
            children: [{ part: 'Indicator', bind: { keepMounted: 'keepMounted' } }],
          },
        ],
      },
      { part: 'Field.Description', children: ['Pick one'] },
    ],
  },
}
