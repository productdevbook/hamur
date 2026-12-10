import { REASONS } from '@hamur/ui-core/events'
import { definePrimitive } from '@hamur/ui-core/primitive/index'
import type { ResolvedOptions } from '@hamur/ui-core/primitive/index'
import {
  getNextToggleGroupValue,
  isToggleGroupDisabled,
  toggleGroupOptions,
} from '@hamur/ui-core/toggle-group'
import type { ToggleGroupApi, ToggleGroupStateInit } from '@hamur/ui-core/toggle-group'
import type { RovingFocus } from '@hamur/ui-core/roving-focus'
import { rovingFocusRoot } from './roving-focus'
import type { PartTree } from '@hamur/ui-core/primitive/index'

type GroupFlags = ResolvedOptions<typeof toggleGroupOptions>
interface GroupView extends ToggleGroupStateInit {
  readonly value: readonly string[]
  readonly pending?: boolean
  readonly actionError?: unknown
}

const on = (flag: boolean) => (flag ? '' : undefined)

/**
 * ToggleGroup as a primitive (01 · The primitive): a group of toggles whose pressed values are its
 * `value`, with its own roving focus unless it sits in a Toolbar (`setToolbar`), whose roving
 * focus its toggles join. Each Toggle links the group (`setGroup`) and reads its value, its
 * disabled state and its roving focus from it.
 */
export const toggleGroupPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'toggle-group',
  options: toggleGroupOptions,
  uses: [
    /* @__PURE__ */ rovingFocusRoot({
      params: (_: GroupView, options: GroupFlags) => ({
        orientation: options.orientation,
        loopFocus: options.loopFocus,
        enableHomeAndEndKeys: true,
      }),
      enabled: (state: GroupView) => !state.inToolbar,
    }),
  ],
  state: () => ({
    inToolbar: false,
    toolbarDisabled: false,
    toolbarRoving: undefined as RovingFocus | undefined,
  }),
  api: (context): Omit<ToggleGroupApi, 'roving'> => ({
    setGroupValue(value, pressed, details) {
      const { options } = context
      const next = getNextToggleGroupValue({
        multiple: options.multiple,
        groupValue: (context.state as unknown as GroupView).value,
        value,
        nextPressed: pressed,
      })
      context.change('value', next, { reason: REASONS.none, shared: details })
    },
    setToolbar(inToolbar, disabled, roving) {
      const state = context.state as unknown as GroupView
      if (state.inToolbar !== inToolbar) context.set('inToolbar', inToolbar)
      if (state.toolbarDisabled !== disabled) context.set('toolbarDisabled', disabled)
      if (state.toolbarRoving !== roving) context.set('toolbarRoving', roving)
    },
  }),
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'group',
        'data-disabled': (state, options) => on(isToggleGroupDisabled(state, options)),
        'data-orientation': (_, options) => options.orientation,
        'data-multiple': (_, options) => on(options.multiple),
        'data-pending': (state) => on((state as unknown as GroupView).pending === true),
      },
      state: (state, options) => ({
        disabled: isToggleGroupDisabled(state, options),
        multiple: options.multiple,
        orientation: options.orientation,
        pending: (state as unknown as GroupView).pending === true,
        actionError: (state as unknown as GroupView).actionError,
      }),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const toggleGroupTags = { root: 'div' } as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const toggleGroupDocs = {
  component: 'ToggleGroup',
  source: 'packages/ui-dom/src/toggle-group.ts',
  parts: {
    ToggleGroup: {
      slot: 'root',
      export: 'ToggleGroup',
      description: 'Provides a shared state to a series of toggle buttons.',
      options: true,
      attributes: {
        'data-disabled': 'Present when the toggle group is disabled.',
        'data-orientation': 'Indicates the orientation of the toggle group.',
        'data-multiple':
          'Present when the toggle group allows multiple buttons to be in the pressed state at the same time.',
        'data-pending': 'Present while a `valueChangeAction` run is pending or waiting.',
      },
      props: {
        defaultValue: {
          type: 'readonly Value[]',
          default: null,
          description:
            'The pressed state of the toggle group represented by an array of\nthe values of all pressed toggle buttons.\nThis is the uncontrolled counterpart of `value`.',
        },
        value: {
          type: 'readonly Value[]',
          description:
            'The pressed state of the toggle group represented by an array of\nthe values of all pressed toggle buttons.\nThis is the controlled counterpart of `defaultValue`.',
        },
        onValueChange: {
          type: '((groupValue: Value[], eventDetails: { reason: "none"; event: Event; cancel: () => void; allowPropagation: () => void; isCanceled: boolean; isPropagationAllowed: boolean; trigger: Element | undefined; }) => void)',
          description: 'Callback fired when the pressed states of the toggle group changes.',
        },
        loopFocus: {
          description:
            'Whether to loop keyboard focus back to the first item\nwhen the end of the list is reached while using the arrow keys.',
        },
        multiple: {
          description:
            'When `false` only one item in the group can be pressed. If any item in\nthe group becomes pressed, the others will become unpressed.\nWhen `true` multiple items can be pressed.',
        },
        orientation: { type: 'Orientation', description: '' },
      },
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const toggleGroupSamples = {
  value: [[], ['a'], ['a', 'c']],
  defaultValue: [undefined, ['b']],
}

export const toggleGroupTree: PartTree = {
  component: 'ToggleGroup',
  root: {
    part: 'ToggleGroup',
    options: true,
    children: [
      { part: 'Toggle', props: { value: 'a' }, children: ['A'] },
      {
        part: 'Toggle',
        props: { value: 'b' },
        bind: { disabled: 'itemDisabled' },
        children: ['B'],
      },
      { part: 'Toggle', props: { value: 'c' }, children: ['C'] },
    ],
  },
}
