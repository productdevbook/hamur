import { contains } from '@hamur/ui-utils/shadowDom'
import type { ChangeAction } from '@hamur/ui-core/action'
import { REASONS } from '@hamur/ui-core/events'
import type { ChangeEventDetails } from '@hamur/ui-core/events'
import { definePrimitive, defineOptions, fieldControl, opt } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  ChangeDetails,
  FieldState,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import {
  getRadioGroupFormValue,
  isRadioGroupDirty,
  isRadioGroupFilled,
} from '@hamur/ui-core/radio-group'
import type { ModifierKey } from './popups/compositeRoot'
import type { FieldLike } from './primitive/fieldControl'
import { GroupFieldLink } from './primitive/groupField'
import type { GroupFieldKind } from './primitive/groupField'
import { RadioGroupInputs } from './radioGroup'
import { rovingFocusRoot } from './roving-focus'
import type { PartTree } from '@hamur/ui-core/primitive/index'

/** A ref the group forwards the chosen radio's hidden input to: a callback or an object. */
export type InputRef =
  | ((input: HTMLInputElement | null) => unknown)
  | { current: HTMLInputElement | null }
  | null

const radioGroupOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.action(
    /* @__PURE__ */ opt.value<unknown, typeof REASONS.none>({
      controlled: true,
      reasons: [REASONS.none],
      doc: 'The controlled value of the radio item that should be currently selected.',
    }),
  ),
  valueChangeAction: /* @__PURE__ */ opt.value<
    ChangeAction<unknown, ChangeDetails<typeof REASONS.none>>
  >({
    action: true,
    doc: 'An async function run after `onValueChange` with the new value and its details, which carry a `signal`. While its promise is pending, the group shows the new value and has `data-pending`; when it rejects, the group shows the last confirmed value again.',
  }),
  onActionError: /* @__PURE__ */ opt.value<
    (error: unknown, details: ChangeDetails<typeof REASONS.none>) => void
  >({
    doc: 'Called with the reason when `valueChangeAction` fails. Without it, the error is reported with `reportError`.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  readOnly: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user should be unable to select a different radio button in the group.',
  }),
  required: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user must choose a value before submitting a form.',
  }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  form: /* @__PURE__ */ opt.string({
    doc: 'Identifies the form that owns the radio inputs. Useful when the radio group is rendered outside the form.',
  }),
  inputRef: /* @__PURE__ */ opt.value<InputRef>({
    doc: 'A ref to access the hidden input element.',
  }),
})

export type RadioGroupFlags = ResolvedOptions<typeof radioGroupOptions>
export interface RadioGroupView {
  readonly value: unknown
  readonly pending?: boolean
  readonly actionError?: unknown
  readonly field: FieldState
  /** Whether an arrow key moved focus in the group since it last had focus. */
  readonly touched: boolean
}

export interface RadioGroupApi {
  /** A radio's change, with its details: `onValueChange`, then the write unless canceled. */
  setValue(value: unknown, details: ChangeEventDetails<typeof REASONS.none>): void
  setTouched(touched: boolean): void
  /** A radio's hidden input, which the group may forward through `inputRef`; returns the release. */
  registerInput(input: HTMLInputElement | null): (() => void) | undefined
}

/** Whether the group, or its Field, is disabled. */
export const isRadioGroupDisabled = (state: RadioGroupView, options: RadioGroupFlags) =>
  Boolean(state.field.disabled || options.disabled)

const flag = (value: boolean) => (value ? '' : undefined)
const aria = (value: boolean) => (value ? 'true' : undefined)
const SHIFT: ModifierKey[] = ['Shift']

type GroupField = Pick<FieldLike, 'setTouched' | 'setFocused' | 'validationMode' | 'validation'>

const registries = new WeakMap<AnyInstance, RadioGroupInputs>()
/** The group's input registry, kept per instance across a rebuilt api (StrictMode). */
function inputsOf(instance: AnyInstance) {
  let registry = registries.get(instance)
  if (!registry) {
    let current: HTMLInputElement | null = null
    let forwarded: InputRef | undefined
    let forward: ((input: HTMLInputElement | null) => void) | undefined
    // The ref the input was given and what it returned, released as React releases a ref.
    let applied: InputRef | undefined
    let cleanup: unknown
    const release = () => {
      if (typeof cleanup === 'function') cleanup()
      else if (typeof applied === 'function') applied(null)
      else if (applied) applied.current = null
      applied = undefined
      cleanup = undefined
    }
    registry = new RadioGroupInputs(() => {
      const ref = (instance.options as RadioGroupFlags).inputRef
      if (!forward || forwarded !== ref) {
        forwarded = ref
        forward = (input) => {
          current = input
          release()
          if (!input || !ref) return
          applied = ref
          if (typeof ref === 'function') cleanup = ref(input)
          else ref.current = input
        }
      }
      return { getCurrent: () => current, forward }
    })
    registries.set(instance, registry)
  }
  return registry
}

const RADIO_GROUP_FIELD: GroupFieldKind = {
  value: (instance) => (instance.state as RadioGroupView).value ?? null,
  registration: (instance, _, disabled) => ({
    enabled: !disabled,
    name: (instance.options as RadioGroupFlags).name,
  }),
  formValue: (value, form, registered) => getRadioGroupFormValue(value, form, registered),
  filled: isRadioGroupFilled,
  dirty: isRadioGroupDirty,
  fillsOnMount: false,
  clearsControlId: false,
  errorsName: (instance, field) => field.name ?? (instance.options as RadioGroupFlags).name,
  changed: (instance, value) => inputsOf(instance).forwardFallback(value),
}

/** A RadioGroup's side of its Field (`GroupFieldLink`): the group is the Field's control. */
export class RadioGroupFieldLink extends GroupFieldLink {
  constructor(instance: AnyInstance) {
    super(instance, RADIO_GROUP_FIELD)
  }
}

/**
 * RadioGroup as a primitive (01 · The primitive): its `value` is the checked radio's, with a roving
 * focus (the arrows, no Home and End, Shift allowed) whose moves select the radio focus lands on.
 * Each Radio links the group (`setGroup`) and reads its value, its flags and its roving focus from
 * it. The group is its Field's control (`RadioGroupFieldLink`) and owns the Field's blur.
 */
export const radioGroupPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'radio-group',
  options: radioGroupOptions,
  uses: [
    /* @__PURE__ */ rovingFocusRoot({
      params: () => ({ enableHomeAndEndKeys: false, modifierKeys: SHIFT }),
    }),
    /* @__PURE__ */ fieldControl({
      value: (state: RadioGroupView) => state.value,
      formReset: true,
      disabled: isRadioGroupDisabled,
    }),
  ],
  state: () => ({ touched: false }),
  api: (context): RadioGroupApi => {
    const { instance } = context
    // A new `inputRef` gets the forwarded input, and the one before it is released.
    context.own(
      instance.watch((tracker) => {
        void (instance.view(tracker).options as RadioGroupFlags).inputRef
        inputsOf(instance).sync()
      }),
    )
    return {
      setValue: (value, details) =>
        void context.change('value', value, { reason: REASONS.none, shared: details as never }),
      setTouched: (touched) => context.set('touched', touched),
      registerInput: (input) => inputsOf(instance).register(input),
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'radiogroup',
        // The group's `id` is the author's.
        id: () => undefined,
        'aria-required': (_, options) => aria(options.required),
        'aria-disabled': (state, options) => aria(isRadioGroupDisabled(state, options)),
        'aria-readonly': (_, options) => aria(options.readOnly),
        'data-disabled': (state, options) => flag(isRadioGroupDisabled(state, options)),
        'data-readonly': (_, options) => flag(options.readOnly),
        'data-required': (_, options) => flag(options.required),
        'data-pending': (state) => flag((state as unknown as RadioGroupView).pending === true),
      },
      on: {
        keydown(event, { api }) {
          // An arrow key is about to move focus to another radio, which selects it.
          if (event.key.startsWith('Arrow')) api.setTouched(true)
        },
        focusout(event, { el, api, state }) {
          if (contains(el, event.relatedTarget as Element | null)) return
          api.setTouched(false)
          const field = api.fieldScope() as GroupField | undefined
          field?.setTouched(true)
          field?.setFocused(false)
          if (field?.validationMode === 'onBlur') field.validation.commit(state.value)
        },
      },
      state: (state, options) => ({
        disabled: isRadioGroupDisabled(state, options),
        readOnly: options.readOnly,
        required: options.required,
        pending: (state as unknown as RadioGroupView).pending === true,
        actionError: (state as unknown as RadioGroupView).actionError,
      }),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const radioGroupTags = { root: 'div' } as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const radioGroupDocs = {
  component: 'RadioGroup',
  source: 'packages/ui-dom/src/radio-group.ts',
  parts: {
    RadioGroup: {
      slot: 'root',
      export: 'RadioGroup',
      description:
        'Provides shared state to a series of radio buttons.\nRenders a `<div>` element.',
      options: true,
      attributes: {
        'data-disabled': 'Present when the radio group is disabled.',
        'data-pending': 'Present while a `valueChangeAction` run is pending or waiting.',
      },
      internal: [
        'data-readonly',
        'data-required',
        'data-touched',
        'data-dirty',
        'data-filled',
        'data-focused',
        'data-valid',
        'data-invalid',
      ],
      accepted: ['id'],
      props: {
        defaultValue: {
          type: 'TValue',
          default: null,
          description:
            'The uncontrolled value of the radio button that should be initially selected.\n\nTo render a controlled radio group, use the `value` prop instead.',
        },
        value: {
          type: 'TValue',
          description:
            'The controlled value of the radio item that should be currently selected.\n\nTo render an uncontrolled radio group, use the `defaultValue` prop instead.',
        },
        onValueChange: {
          type: '((value: TValue, eventDetails: { reason: "none"; event: Event; cancel: () => void; allowPropagation: () => void; isCanceled: boolean; isPropagationAllowed: boolean; trigger: Element | undefined; }) => void)',
          description: 'Callback fired when the value changes.',
        },
        form: {
          description:
            'Identifies the form that owns the radio inputs.\nUseful when the radio group is rendered outside the form.',
        },
        inputRef: {
          type: 'React.Ref<HTMLInputElement>',
        },
      },
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const radioGroupSamples = {
  value: ['a', 'b'],
  defaultValue: [undefined, 'b'],
  name: [undefined, 'letter'],
}

export const radioGroupTree: PartTree = {
  component: 'RadioGroup',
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
          { part: 'Radio.Root', props: { value: 'a' }, children: [{ part: 'Radio.Indicator' }] },
          {
            part: 'Radio.Root',
            props: { value: 'b' },
            bind: { disabled: 'itemDisabled' },
            children: [{ part: 'Radio.Indicator' }],
          },
        ],
      },
      { part: 'Field.Description', children: ['Pick one'] },
    ],
  },
}
