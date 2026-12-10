import type { ChangeAction } from './action'
import type { PartTree } from './primitive'
import { createChangeEventDetails, REASONS, toNativeEvent } from './events'
import type { ChangeEventDetails } from './events'
import { defineOptions, definePrimitive, linked, opt, pressable } from './primitive'
import type { AnyInstance, Behavior, ChangeDetails, Linked, ResolvedOptions } from './primitive'
import { rovingFocusItem } from './roving-focus'
import type { RovingFocus } from './roving-focus'
import { isToggleGroupDisabled } from './toggle-group'
import type { ToggleGroupApi, ToggleGroupShape } from './toggle-group'
import type { Props } from './props'

export interface ToggleState {
  pressed: boolean
  disabled: boolean
}

/** The state `pressedChangeAction` adds (decision 210). */
export interface ToggleActionState {
  /** Whether a `pressedChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last run failed, until the next change starts. */
  actionError: unknown
}

export interface ToggleOptions<Reason extends string = typeof REASONS.none> {
  pressed: boolean
  /** The toggle's value inside a toggle group; falsy outside one. */
  value?: string | undefined
  onPressedChange?: ((pressed: boolean, details: ChangeEventDetails<Reason>) => void) | undefined
  /** Reports the change to the enclosing toggle group, when there is one. */
  setGroupValue?:
    | ((value: string, pressed: boolean, details: ChangeEventDetails<Reason>) => void)
    | undefined
  /** The details a press reports; `none` with no trigger when not given. */
  createDetails?: ((event: any) => ChangeEventDetails<Reason>) | undefined
  /** Commits an uncontrolled change. */
  setPressed(pressed: boolean): void
}

/** The metadata a toggle registers with a composite (toolbar, toggle group) parent. */
export function getToggleItemMetadata(disabled: boolean) {
  // A disabled toggle is natively disabled and cannot hold roving focus.
  return { disabled, focusableWhenDisabled: false }
}

export function getToggleProps<Reason extends string = typeof REASONS.none>(
  options: ToggleOptions<Reason>,
): Props {
  const { pressed, value } = options
  return {
    'aria-pressed': pressed,
    onClick(event: any) {
      const nextPressed = !pressed
      const details = options.createDetails
        ? options.createDetails(event)
        : (createChangeEventDetails(
            REASONS.none,
            toNativeEvent(event),
          ) as ChangeEventDetails<Reason>)

      // `onPressedChange` runs before the group commits so that canceling here
      // can also veto the group value change, which shares this `details` object.
      options.onPressedChange?.(nextPressed, details)
      if (details.isCanceled) {
        return
      }

      if (value) {
        options.setGroupValue?.(value, nextPressed, details)
      }
      if (details.isCanceled) {
        return
      }

      options.setPressed(nextPressed)
    },
  }
}

/** What the renderer reads from the toggle's enclosing ToggleGroup and composite root. */
export interface ToggleParent {
  /** The group's pressed values; `undefined` outside a ToggleGroup. */
  readonly value: readonly unknown[] | undefined
  readonly disabled: boolean
  /** The group's change, after `onPressedChange` and with its details. */
  readonly setGroupValue:
    | ((value: string, pressed: boolean, details: ChangeDetails) => void)
    | undefined
  /** Inside a composite root (a Toolbar, a ToggleGroup): `pressable`'s `composite`. */
  readonly composite: boolean
  /** The toggle's value in the group while its `value` is unset or empty. */
  readonly id: string | undefined
}

export const NO_TOGGLE_PARENT: ToggleParent = {
  value: undefined,
  disabled: false,
  setGroupValue: undefined,
  composite: false,
  id: undefined,
}

export interface ToggleParentApi {
  /** Writes the renderer's group and composite values; equal values write nothing. */
  setParent(parent: ToggleParent): void
  /** Links the enclosing ToggleGroup's instance (`toggleGroupPrimitive`), or none. */
  setGroup(group: AnyInstance | undefined): void
}

/**
 * The toggle's enclosing ToggleGroup and composite root (rule 6): a renderer capability, which
 * each renderer implements once by reading its group and writing `setParent`, and by registering
 * the part as a composite item (`getToggleItemMetadata`) inside a group.
 */
function toggleParent(): Behavior<
  {},
  { parent: ToggleParent; group: ReturnType<typeof linked<ToggleGroupShape>> },
  ToggleParentApi
> {
  return {
    name: 'toggleParent',
    capability: { name: 'toggleParent' },
    state: () => ({ parent: NO_TOGGLE_PARENT, group: linked<ToggleGroupShape>() }),
    api: (context) => ({
      setGroup(group) {
        const current = context.state.group as Linked<ToggleGroupShape> | undefined
        if (current?.instance !== group) context.set('group', group as never)
      },
      setParent(parent) {
        const current = context.state.parent as unknown as Record<string, unknown>
        for (const name in parent) {
          if (!Object.is(current[name], parent[name as keyof ToggleParent])) {
            context.set('parent', parent)
            return
          }
        }
      },
    }),
  }
}

const toggleOptions = /* @__PURE__ */ defineOptions({
  pressed: /* @__PURE__ */ opt.action(
    /* @__PURE__ */ opt.boolean({
      controlled: true,
      default: false,
      reasons: [REASONS.none],
      doc: 'Whether the toggle button is currently pressed.',
    }),
  ),
  pressedChangeAction: /* @__PURE__ */ opt.value<
    ChangeAction<boolean, ChangeDetails<typeof REASONS.none>>
  >({
    action: true,
    doc: 'An async function run after `onPressedChange` with the new value and its details, which carry a `signal`. While its promise is pending, the toggle shows the new value and has `data-pending`; when it rejects, the toggle shows the last confirmed value again.',
  }),
  onActionError: /* @__PURE__ */ opt.value<
    (error: unknown, details: ChangeDetails<typeof REASONS.none>) => void
  >({
    doc: 'Called with the reason when `pressedChangeAction` fails. Without it, the error is reported with `reportError`.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  value: /* @__PURE__ */ opt.string({
    doc: 'A unique string that identifies the toggle when used inside a toggle group.',
  }),
  nativeButton: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
  }),
})

export interface ToggleView {
  readonly pressed: boolean
  readonly pending?: boolean
  readonly actionError?: unknown
  readonly parent: ToggleParent
  readonly group: Linked<ToggleGroupShape> | undefined
  readonly tabStop: boolean
}
type ToggleFlags = ResolvedOptions<typeof toggleOptions>

const isDisabled = (state: ToggleView, options: ToggleFlags) =>
  options.disabled ||
  state.parent.disabled ||
  (state.group !== undefined && isToggleGroupDisabled(state.group.state, state.group.options))
const itemValue = (state: ToggleView, options: ToggleFlags) => options.value || state.parent.id
/** The group's own roving focus, or in a Toolbar the Toolbar's. */
const rovingOf = (state: ToggleView): RovingFocus | undefined =>
  state.group === undefined
    ? undefined
    : state.group.state.inToolbar
      ? state.group.state.toolbarRoving
      : (state.group.instance.api as ToggleGroupApi).roving
const groupValue = (state: ToggleView) => state.group?.state.value ?? state.parent.value
const isPressed = (state: ToggleView, options: ToggleFlags) => {
  const group = groupValue(state)
  if (!group) return state.pressed
  const value = itemValue(state, options)
  return value !== undefined && group.indexOf(value) > -1
}
const present = (on: boolean) => (on ? '' : undefined)
const TOGGLE_METADATA = [getToggleItemMetadata(false), getToggleItemMetadata(true)]

/**
 * Toggle as a primitive (01 · The primitive): a pressable two-state button. Inside a ToggleGroup
 * its pressed state is the group's: a press runs `onPressedChange`, then the group's change with
 * the same details (canceling either vetoes the rest), then the uncontrolled write.
 */
export const togglePrimitive = /* @__PURE__ */ definePrimitive({
  name: 'toggle',
  options: toggleOptions,
  uses: [
    /* @__PURE__ */ toggleParent(),
    /* @__PURE__ */ pressable({
      disabled: isDisabled,
      native: (options: ToggleFlags) => options.nativeButton,
      composite: (state: ToggleView) => state.parent.composite || state.group !== undefined,
      tabStop: (state: ToggleView) => (rovingOf(state) ? state.tabStop : undefined),
    }),
    /* @__PURE__ */ rovingFocusItem({
      roving: rovingOf,
      nested: (state: ToggleView) => Boolean(state.group?.state.inToolbar),
      metadata: (state: ToggleView, options: ToggleFlags) =>
        TOGGLE_METADATA[Number(Boolean(isDisabled(state, options)))],
    }),
  ],
  api: (context) => ({
    toggle(event?: Event) {
      const { state, options } = context
      const next = !isPressed(state, options)
      const value = itemValue(state, options)
      const setGroupValue = state.group
        ? (state.group.instance.api as ToggleGroupApi).setGroupValue
        : state.parent.setGroupValue
      return context.change('pressed', next, {
        reason: REASONS.none,
        event,
        beforeWrite:
          value && setGroupValue
            ? (details: ChangeDetails) => setGroupValue(value, next, details)
            : undefined,
      })
    },
  }),
  slots: (slot) => ({
    root: slot({
      props: {
        type: /* @__PURE__ */ opt.string({ doc: 'Ignored: a toggle is always `type="button"`.' }),
        form: /* @__PURE__ */ opt.string({ doc: 'Ignored: a toggle never belongs to a form.' }),
      },
      attrs: {
        'aria-pressed': (state, options) => String(isPressed(state, options)),
        'data-pressed': (state, options) => present(isPressed(state, options)),
        'data-disabled': (state, options) => present(isDisabled(state, options)),
        'data-pending': (state: ToggleView) => present(state.pending === true),
      },
      press({ state, options, api }, event) {
        if (!isDisabled(state, options)) api.toggle(event)
      },
      state: (state: ToggleView, options: ToggleFlags): ToggleState & ToggleActionState => ({
        pressed: isPressed(state, options),
        disabled: isDisabled(state, options),
        pending: state.pending === true,
        actionError: state.actionError,
      }),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const toggleTags = { root: 'button' } as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const toggleDocs = {
  component: 'Toggle',
  source: 'packages/ui-core/src/toggle.ts',
  parts: {
    Toggle: {
      slot: 'root',
      export: 'Toggle',
      description: 'A two-state button that can be on or off.\nRenders a `<button>` element.',
      options: true,
      attributes: {
        'data-pressed': 'Present when the toggle button is pressed.',
        'data-disabled': 'Present when the toggle button is disabled.',
        'data-pending': 'Present while a `pressedChangeAction` run is pending or waiting.',
      },
      accepted: ['type', 'form'],
      props: {
        value: {
          type: 'TValue',
          description:
            'A unique string that identifies the toggle when used\ninside a toggle group.',
        },
        defaultPressed: {
          description:
            'Whether the toggle button is currently pressed.\nThis is the uncontrolled counterpart of `pressed`.',
        },
        pressed: {
          description:
            'Whether the toggle button is currently pressed.\nThis is the controlled counterpart of `defaultPressed`.',
        },
        onPressedChange: {
          description: 'Callback fired when the pressed state is changed.',
        },
        nativeButton: {
          description:
            'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
        },
      },
      omit: ['type', 'form'],
    },
  },
}

export const toggleTree: PartTree = {
  component: 'Toggle',
  root: {
    part: 'ToggleGroup',
    when: 'group',
    bind: { defaultValue: { when: 'pressed|defaultPressed', value: ['a'], otherwise: [] } },
    children: [
      { part: 'Toggle', when: 'group', options: true, children: ['A'] },
      {
        part: 'Toggle',
        when: '!group',
        keep: true,
        options: true,
        bind: { pressed: 'pressed', defaultPressed: 'defaultPressed' },
        children: ['A'],
      },
      { part: 'Toggle', when: 'group', props: { value: 'b' }, children: ['B'] },
    ],
  },
}
