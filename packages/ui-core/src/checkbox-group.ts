import type { ChangeAction } from './action'
import { fieldValidityMapping, isEligibleInput } from './field'
import type { RegisteredInputs } from './field'
import { REASONS } from './events'
import type { ChangeEventDetails } from './events'
import { defineOptions, definePrimitive, fieldControl, opt } from './primitive'
import type { ChangeDetails, FieldState, ResolvedOptions } from './primitive'
import type { Props } from './props'
import type { PartTree } from './primitive'

type NoneDetails = ChangeEventDetails<typeof REASONS.none>
type ValueChange = (value: string[], details: NoneDetails) => void
type CheckedChange = (checked: boolean, details: NoneDetails) => void

const EMPTY: readonly string[] = []

export interface CheckboxGroupState {
  disabled: boolean
}

/** The state `valueChangeAction` adds (decision 210). */
export interface CheckboxGroupActionState {
  /** Whether a `valueChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last run failed, until the next change starts. */
  actionError: unknown
}

export const checkboxGroupStateAttributes = fieldValidityMapping

export interface CheckboxGroupParentParams {
  allValues?: string[] | undefined
  value: string[]
  onValueChange?: ValueChange | undefined
}

export interface CheckboxGroupParentProps {
  indeterminate: boolean
  checked: boolean
  'aria-controls': string | undefined
  onCheckedChange: CheckedChange
}

export interface CheckboxGroupChildProps {
  checked: boolean
  onCheckedChange: CheckedChange
}

/** What a checkbox reads from its group's parent controller. */
export type CheckboxGroupParentApi = Pick<
  CheckboxGroupParent,
  'getParentProps' | 'getChildProps' | 'registerChildId' | 'disabledStates'
>

/**
 * The state behind a parent checkbox: it tells a group's children apart from its parent, maps the
 * group value to the parent's `checked`/`indeterminate` and decides what a click on the parent
 * selects. `getParams` returns the latest props; `onChange` asks the adapter to render again when
 * the registry of child ids or the cycling status changed.
 */
export class CheckboxGroupParent {
  /** The disabled state of each child checkbox, by value. */
  readonly disabledStates = new Map<string, boolean>()

  /** Increments whenever the registry of child ids or the status changes; memoized context values depend on it. */
  version = 0

  private status: 'on' | 'off' | 'mixed' = 'mixed'
  private uncontrolledState: string[]
  // A `Map` rather than an object: checkbox values are consumer data, and a value like
  // `constructor` would otherwise read straight off `Object.prototype`.
  private childIds = new Map<string, readonly string[]>()

  constructor(
    private getParams: () => CheckboxGroupParentParams,
    private onChange: () => void,
  ) {
    this.uncontrolledState = getParams().value
  }

  /** Reports the `id` of the element a child checkbox exposes; returns the unregister function. */
  registerChildId = (childValue: string, childId: string) => {
    this.childIds.set(childValue, (this.childIds.get(childValue) ?? EMPTY).concat(childId))
    this.notify()

    return () => {
      const nextIds = (this.childIds.get(childValue) ?? EMPTY).filter((id) => id !== childId)
      if (nextIds.length === 0) {
        this.childIds.delete(childValue)
      } else {
        this.childIds.set(childValue, nextIds)
      }
      this.notify()
    }
  }

  private notify() {
    this.version += 1
    this.onChange()
  }

  private setStatus(status: 'on' | 'off' | 'mixed') {
    if (this.status !== status) {
      this.status = status
      this.notify()
    }
  }

  getParentProps = (): CheckboxGroupParentProps => {
    const { allValues = EMPTY as string[], value } = this.getParams()
    return {
      indeterminate: value.length !== allValues.length && value.length > 0,
      checked: value.length === allValues.length,
      // Children report their own rendered id, so a custom `id` survives and no unmounted
      // element is named.
      'aria-controls':
        allValues.flatMap((v) => this.childIds.get(v) ?? EMPTY).join(' ') || undefined,
      onCheckedChange: (_, details) => {
        const { onValueChange } = this.getParams()
        const uncontrolledState = this.uncontrolledState

        // None except the disabled ones that are checked, which can't be changed.
        const none = allValues.filter(
          (v) => this.disabledStates.get(v) && uncontrolledState.includes(v),
        )
        // "All" that are valid:
        // - any that aren't disabled
        // - disabled ones that are checked
        const all = allValues.filter(
          (v) => !this.disabledStates.get(v) || uncontrolledState.includes(v),
        )

        const allOnOrOff = uncontrolledState.length === all.length || uncontrolledState.length === 0

        if (allOnOrOff) {
          if (value.length === all.length) {
            onValueChange?.(none, details)
          } else {
            onValueChange?.(all, details)
          }
          return
        }

        let nextStatus: 'on' | 'off' | 'mixed' = 'mixed'
        let nextValue = uncontrolledState

        if (this.status === 'mixed') {
          nextStatus = 'on'
          nextValue = all
        } else if (this.status === 'on') {
          nextStatus = 'off'
          nextValue = none
        }

        onValueChange?.(nextValue, details)

        if (!details.isCanceled) {
          this.setStatus(nextStatus)
        }
      },
    }
  }

  getChildProps = (childValue: string): CheckboxGroupChildProps => {
    const { value } = this.getParams()
    return {
      checked: value.includes(childValue),
      onCheckedChange: (nextChecked, details) => {
        const { onValueChange } = this.getParams()
        const newValue = value.slice()
        if (nextChecked) {
          newValue.push(childValue)
        } else {
          newValue.splice(newValue.indexOf(childValue), 1)
        }

        onValueChange?.(newValue, details)

        if (!details.isCanceled) {
          this.uncontrolledState = newValue
          this.setStatus('mixed')
        }
      },
    }
  }
}

/** The props of the group element. */
export function getCheckboxGroupProps(options: {
  id: string | undefined
  labelledBy: string | undefined
}): Props {
  return { id: options.id, role: 'group', 'aria-labelledby': options.labelledBy }
}

/** Whether the group counts as filled for the Field (it has a ticked checkbox). */
export function isCheckboxGroupFilled(value: readonly string[]) {
  return value.length > 0
}

/** Whether the group's value differs from the Field's initial value. */
export function isCheckboxGroupDirty(value: readonly string[], initialValue: unknown) {
  const initial = Array.isArray(initialValue) ? (initialValue as readonly string[]) : EMPTY
  return value.length !== initial.length || value.some((item, index) => item !== initial[index])
}

/**
 * The value a form submits for the group: the group value, restricted to the checked inputs that
 * belong to the form being submitted.
 */
export function getCheckboxGroupFormValue(
  value: string[],
  formElement: HTMLFormElement | null,
  registeredInputs: RegisteredInputs,
) {
  if (!formElement) {
    return value
  }

  const successfulValues = new Set<string>()
  for (const [input, registration] of registeredInputs) {
    if (registration.value !== undefined && input.checked && isEligibleInput(input, formElement)) {
      successfulValues.add(registration.value)
    }
  }

  return value.filter((inputValue) => successfulValues.has(inputValue))
}

/** The group value after a grouped checkbox (not a parent) is ticked or unticked. */
export function getNextCheckboxGroupValue(
  groupValue: readonly string[],
  value: string,
  nextChecked: boolean,
) {
  return nextChecked ? [...groupValue, value] : groupValue.filter((item) => item !== value)
}

const groupOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.action(
    /* @__PURE__ */ opt.value<string[], typeof REASONS.none>({
      controlled: true,
      default: EMPTY as string[],
      nullDefault: true,
      reasons: [REASONS.none],
      doc: 'Names of the checkboxes in the group that should be ticked.',
    }),
  ),
  valueChangeAction: /* @__PURE__ */ opt.value<
    ChangeAction<string[], ChangeDetails<typeof REASONS.none>>
  >({
    action: true,
    doc: 'An async function run after `onValueChange` with the new value and its details, which carry a `signal`. While its promise is pending, the group shows the new value and has `data-pending`; when it rejects, the group shows the last confirmed value again.',
  }),
  onActionError: /* @__PURE__ */ opt.value<
    (error: unknown, details: ChangeDetails<typeof REASONS.none>) => void
  >({
    doc: 'Called with the reason when `valueChangeAction` fails. Without it, the error is reported with `reportError`.',
  }),
  allValues: /* @__PURE__ */ opt.value<string[]>({
    doc: 'Names of all checkboxes in the group. Use this when creating a parent checkbox.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
})

export type CheckboxGroupFlags = ResolvedOptions<typeof groupOptions>
type Status = 'on' | 'off' | 'mixed'

const groupState = () => ({
  /** What a press on the parent selects next, once a press on a child made it `mixed`. */
  status: 'mixed' as Status,
  /** The value a child last set, which the parent's press in the `mixed` status restores. */
  uncontrolled: undefined as readonly string[] | undefined,
  /** The ids the children rendered, by value, for the parent's `aria-controls`. */
  childIds: new Map<string, readonly string[]>() as ReadonlyMap<string, readonly string[]>,
  /** The disabled state of each child, by value: read by a press, never rendered. */
  childDisabled: new Map<string, boolean>(),
  /** The renderer's labelable scope the group renders in, which a checkbox compares with its own. */
  scope: undefined as unknown,
})

/** The group's state as a checkbox reads it through its `group` key. */
export interface CheckboxGroupView {
  readonly value: string[]
  readonly pending?: boolean
  readonly actionError?: unknown
  readonly status: Status
  readonly uncontrolled: readonly string[] | undefined
  readonly childIds: ReadonlyMap<string, readonly string[]>
  readonly childDisabled: Map<string, boolean>
  readonly scope: unknown
  readonly field: FieldState
}

/** Whether the group ignores user interaction: its own `disabled` or its Field's. */
export const isCheckboxGroupDisabled = (state: CheckboxGroupView, options: CheckboxGroupFlags) =>
  Boolean(options.disabled || state.field.disabled)

/** The parent checkbox's state: ticked when every value is, mixed when some are. */
export function getCheckboxGroupParentState(state: CheckboxGroupView, options: CheckboxGroupFlags) {
  const all = options.allValues ?? EMPTY
  const { length } = state.value
  return { checked: length === all.length, indeterminate: length !== all.length && length > 0 }
}

/** The parent checkbox's `aria-controls`: the ids the children rendered, in `allValues` order. */
export const getCheckboxGroupControls = (state: CheckboxGroupView, options: CheckboxGroupFlags) =>
  (options.allValues ?? EMPTY).flatMap((v) => state.childIds.get(v) ?? EMPTY).join(' ') || undefined

export interface CheckboxGroupApi {
  /** `onValueChange` with the change's details, then the uncontrolled write unless canceled. */
  setValue(value: string[], details: NoneDetails): boolean
  /** A press on the parent checkbox: all, none, or the value the children last set. */
  toggleParent(details: NoneDetails): void
  /** A press on a child of a group with `allValues`. */
  toggleChild(value: string, checked: boolean, details: NoneDetails): void
  /** A child's rendered id, for the parent's `aria-controls`; returns the removal. */
  registerChild(value: string, id: string): () => void
  /** A child's disabled state, which the parent's press keeps; returns the removal. */
  setChildDisabled(value: string, disabled: boolean): () => void
  /** Writes the renderer's labelable scope. */
  setScope(scope: unknown): void
}

/**
 * CheckboxGroup as a primitive (01 · The primitive): the value its checkboxes tick, and the parent
 * checkbox's state (`getCheckboxGroupParentState`), press and `aria-controls`. A checkbox reaches
 * the group through its `group` state key (`linked`), which its renderer writes. The Field's
 * attributes are the `fieldControl` behavior's; dom's `CheckboxGroupFieldLink` registers the
 * group with its Field.
 */
export const checkboxGroupPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'checkbox-group',
  options: groupOptions,
  uses: [/* @__PURE__ */ fieldControl({ value: (state: CheckboxGroupView) => state.value })],
  state: groupState,
  api: (context): CheckboxGroupApi => {
    const state = context.state as unknown as CheckboxGroupView
    const set = context.set as (key: string, value: unknown) => void
    const setValue = (value: string[], details: NoneDetails) =>
      context.change('value', value, { reason: REASONS.none, shared: details as never })
    return {
      setValue,
      toggleParent(details) {
        const { allValues = EMPTY as string[] } = context.options
        const { value, childDisabled } = state
        // Read when first needed, not when the instance is made: a renderer that makes it before
        // its inputs are bound (Angular) has no value yet.
        const { defaultValue } = context.options as { defaultValue?: string[] }
        const uncontrolled = state.uncontrolled ?? context.options.value ?? defaultValue ?? EMPTY
        // None but the disabled ones that are ticked; all but the disabled ones that are not.
        const none = allValues.filter((v) => childDisabled.get(v) && value.includes(v))
        const all = allValues.filter((v) => !childDisabled.get(v) || value.includes(v))
        const mixed = uncontrolled.filter((v) => !childDisabled.get(v) || value.includes(v))
        for (const v of none) if (!mixed.includes(v)) mixed.push(v)
        if (mixed.length === all.length || mixed.length === none.length) {
          setValue(value.length === all.length ? none : all, details)
          return
        }
        const status = state.status
        const next: Status = status === 'mixed' ? 'on' : status === 'on' ? 'off' : 'mixed'
        setValue(next === 'on' ? all : next === 'off' ? none : mixed, details)
        if (!details.isCanceled) set('status', next)
      },
      toggleChild(childValue, checked, details) {
        const next = state.value.slice()
        if (checked) next.push(childValue)
        else next.splice(next.indexOf(childValue), 1)
        setValue(next, details)
        if (!details.isCanceled) {
          set('uncontrolled', next)
          set('status', 'mixed')
        }
      },
      registerChild(childValue, id) {
        const write = (ids: readonly string[]) => {
          const next = new Map(state.childIds)
          if (ids.length) next.set(childValue, ids)
          else next.delete(childValue)
          set('childIds', next)
        }
        write((state.childIds.get(childValue) ?? EMPTY).concat(id))
        return () =>
          write((state.childIds.get(childValue) ?? EMPTY).filter((other) => other !== id))
      },
      setChildDisabled(childValue, disabled) {
        state.childDisabled.set(childValue, disabled)
        return () => state.childDisabled.delete(childValue)
      },
      setScope: (scope) => set('scope', scope),
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'group',
        // The group's `id` is the author's, and the group is never `aria-invalid` itself.
        id: () => undefined,
        'aria-invalid': () => undefined,
        'data-disabled': (state, options) =>
          isCheckboxGroupDisabled(state as never, options) ? '' : undefined,
        'data-pending': (state) => ((state as never as CheckboxGroupView).pending ? '' : undefined),
      },
      state: (state, options) => ({
        disabled: isCheckboxGroupDisabled(state as never, options),
        pending: (state as never as CheckboxGroupView).pending === true,
        actionError: (state as never as CheckboxGroupView).actionError,
      }),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const checkboxGroupTags = { root: 'div' } as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const checkboxGroupDocs = {
  component: 'CheckboxGroup',
  source: 'packages/ui-core/src/checkbox-group.ts',
  parts: {
    CheckboxGroup: {
      slot: 'root',
      export: 'CheckboxGroup',
      description: 'Provides a shared state to a series of checkboxes.',
      options: true,
      attributes: {
        'data-disabled': 'Present when the checkbox group is disabled.',
        'data-pending': 'Present while a `valueChangeAction` run is pending or waiting.',
      },
      internal: [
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
          type: 'string[]',
          default: null,
          description:
            'Names of the checkboxes in the group that should be initially ticked.\n\nTo render a controlled checkbox group, use the `value` prop instead.',
        },
        value: {
          type: 'string[]',
          description:
            'Names of the checkboxes in the group that should be ticked.\n\nTo render an uncontrolled checkbox group, use the `defaultValue` prop instead.',
        },
        onValueChange: {
          type: '((value: string[], eventDetails: { reason: "none"; event: Event; cancel: () => void; allowPropagation: () => void; isCanceled: boolean; isPropagationAllowed: boolean; trigger: Element | undefined; }) => void)',
          description:
            'Event handler called when a checkbox in the group is ticked or unticked.\nProvides the new value as an argument.',
        },
        allValues: {
          type: 'string[]',
        },
      },
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const checkboxGroupSamples = {
  value: [[], ['fuji'], ['fuji', 'gala']],
  defaultValue: [undefined, ['gala']],
}

export const checkboxGroupTree: PartTree = {
  component: 'CheckboxGroup',
  root: {
    part: 'Field.Root',
    props: { name: 'apple' },
    when: 'field',
    children: [
      { part: 'Field.Label', children: ['Apples'] },
      {
        part: 'CheckboxGroup',
        keep: true,
        bind: { allValues: { when: 'parent', value: ['fuji', 'gala'] } },
        options: true,
        children: [
          {
            part: 'Checkbox.Root',
            props: { parent: true },
            when: 'parent',
            children: [{ part: 'Checkbox.Indicator' }],
          },
          {
            part: 'Checkbox.Root',
            props: { value: 'fuji' },
            bind: { disabled: 'childDisabled' },
            children: [{ part: 'Checkbox.Indicator' }],
          },
          {
            part: 'Checkbox.Root',
            props: { value: 'gala' },
            children: [{ part: 'Checkbox.Indicator' }],
          },
        ],
      },
    ],
  },
}
