import {
  TOOLBAR_LINK_METADATA,
  getToolbarDisabledIndices,
  getToolbarSeparatorOrientation,
} from '@hamur/ui-core/toolbar'
import type { ToolbarItemMetadata, ToolbarOrientation } from '@hamur/ui-core/toolbar'
import { defineOptions, definePrimitive, opt, pressable } from '@hamur/ui-core/primitive/index'
import type { Keyed, PartContext, ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { rovingFocusRoot, rovingFocusSlots } from './roving-focus'
import type { RovingFocusRootApi, RovingFocusSlotsApi } from './roving-focus'
import type { PartTree } from '@hamur/ui-core/primitive/index'

export const toolbarOptions = /* @__PURE__ */ defineOptions({
  loopFocus: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'If `true`, using keyboard navigation will wrap focus to the other end of the toolbar once the end is reached.',
  }),
  disabled: /* @__PURE__ */ opt.boolean(),
  orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'], {
    default: 'horizontal',
    doc: 'The orientation of the toolbar.',
  }),
})

type ToolbarFlags = ResolvedOptions<typeof toolbarOptions>
export interface ToolbarView {
  readonly disabledIndices: number[] | undefined
  readonly tabStop: Keyed<unknown>
}

export interface ToolbarApi extends RovingFocusRootApi, RovingFocusSlotsApi {
  /** Keeps `disabledIndices` to the items' metadata; returns the stop. */
  watchItems(): () => void
  /** Calls `fn` now and each time the root's `disabled` turns; returns the stop. */
  watchDisabled(fn: () => void): () => void
}

const on = (flag: boolean | undefined) => (flag ? '' : undefined)

const key = /* @__PURE__ */ opt.value<unknown>({ internal: true })
const groupDisabled = /* @__PURE__ */ opt.boolean({
  internal: true,
  doc: 'Whether the enclosing Toolbar.Group is disabled (the renderer fills it).',
})
const itemDisabled = /* @__PURE__ */ opt.boolean({
  default: false,
  doc: 'When `true` the item is disabled.',
})
const focusableWhenDisabled = /* @__PURE__ */ opt.boolean({
  default: true,
  doc: 'When `true` the item remains focusable when disabled.',
})
const itemProps = { key, groupDisabled, focusableWhenDisabled, disabled: itemDisabled }
const buttonProps = {
  key,
  groupDisabled,
  focusableWhenDisabled,
  nativeButton: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
  }),
  disabled: itemDisabled,
}

export interface ToolbarItemProps {
  readonly key?: unknown
  readonly groupDisabled?: boolean | undefined
  readonly disabled?: boolean | undefined
  readonly focusableWhenDisabled?: boolean | undefined
}

/** A disabled toolbar, or toolbar group, disables each of its items. */
export const isToolbarItemDisabled = (_: unknown, options: ToolbarFlags, props: ToolbarItemProps) =>
  Boolean(options.disabled || props.groupDisabled || props.disabled)
const isFocusable = (props: ToolbarItemProps) => props.focusableWhenDisabled ?? true

const METADATA: ToolbarItemMetadata[][] = [false, true].map((disabled) =>
  [false, true].map((focusable) => ({ disabled, focusableWhenDisabled: focusable })),
)
const metadataOf = (state: ToolbarView, options: ToolbarFlags, props: ToolbarItemProps) =>
  props.focusableWhenDisabled === undefined
    ? TOOLBAR_LINK_METADATA
    : METADATA[Number(isToolbarItemDisabled(state, options, props))][Number(isFocusable(props))]

const tabIndexOf = (state: ToolbarView, _: ToolbarFlags, props: ToolbarItemProps) =>
  state.tabStop.is(props.key) ? '0' : '-1'
const itemAttrs = {
  tabindex: tabIndexOf,
  'data-orientation': (_: ToolbarView, options: ToolbarFlags) => options.orientation,
  'data-disabled': (state: ToolbarView, options: ToolbarFlags, props: ToolbarItemProps) =>
    on(isToolbarItemDisabled(state, options, props)),
  'data-focusable': (_: ToolbarView, __: ToolbarFlags, props: ToolbarItemProps) =>
    on(isFocusable(props)),
}
const itemState = (state: ToolbarView, options: ToolbarFlags, props: ToolbarItemProps) => ({
  disabled: isToolbarItemDisabled(state, options, props),
  orientation: options.orientation as ToolbarOrientation,
  focusable: isFocusable(props),
})
const preventWhenDisabled = (
  event: Event,
  part: { state: ToolbarView; options: ToolbarFlags; props: ToolbarItemProps },
) => {
  if (isToolbarItemDisabled(part.state, part.options, part.props)) event.preventDefault()
}

/**
 * A disabled button that stays focusable has no `disabled` attribute, though the component it
 * renders (a Menu.Trigger given `disabled`) writes one: it is taken off after each render.
 */
function keepEnabled(
  el: Element,
  part: PartContext<ToolbarView, ToolbarFlags, unknown, ToolbarItemProps>,
) {
  const run = () => {
    if (
      el.tagName === 'BUTTON' &&
      (el as HTMLButtonElement).disabled &&
      isFocusable(part.props) &&
      isToolbarItemDisabled(part.state, part.options, part.props)
    )
      (el as HTMLButtonElement).disabled = false
  }
  run()
  return part.watchProps?.(run)
}

/**
 * Toolbar as a primitive (01 · The primitive): a roving focus group whose buttons, inputs and
 * links are repeated slots of its instance (each told apart by its `key`), and whose other items
 * (a ToggleGroup's toggles, the triggers a Toolbar.Button renders) register with `roving`.
 * Items that are disabled and not focusable when disabled are skipped by the arrow keys.
 */
export const toolbarPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'toolbar',
  options: toolbarOptions,
  uses: [
    /* @__PURE__ */ rovingFocusRoot({
      params: (state: ToolbarView, options: ToolbarFlags) => ({
        orientation: options.orientation,
        loopFocus: options.loopFocus,
        disabledIndices: state.disabledIndices,
      }),
    }),
    /* @__PURE__ */ rovingFocusSlots({
      slots: ['button', 'input', 'link'],
      metadata: metadataOf,
    }),
    /* @__PURE__ */ pressable({
      slot: 'button',
      disabled: isToolbarItemDisabled,
      native: (_: unknown, props: { nativeButton?: boolean | undefined }) =>
        props.nativeButton ?? true,
      focusableWhenDisabled: (_: unknown, props: ToolbarItemProps) => isFocusable(props),
      composite: () => true,
    }),
  ],
  state: () => ({ disabledIndices: undefined as number[] | undefined }),
  api: (context): Pick<ToolbarApi, 'watchItems' | 'watchDisabled'> => ({
    watchDisabled: (fn) =>
      context.instance.watch((tracker) => {
        void (context.instance.view(tracker).options as ToolbarFlags).disabled
        fn()
      }),
    watchItems() {
      const { roving } = context.instance.api as ToolbarApi
      return roving.subscribe(() => {
        const next = getToolbarDisabledIndices(roving.map.values() as never)
        const last = (context.state as unknown as ToolbarView).disabledIndices
        if (last && last.length === next.length && last.every((value, i) => value === next[i]))
          return
        context.set('disabledIndices', next)
      })
    },
  }),
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'toolbar',
        'aria-orientation': (_, options) => options.orientation,
        'data-orientation': (_, options) => options.orientation,
        'data-disabled': (_, options) => on(options.disabled),
      },
      bind: (_, part) => part.api.watchItems(),
      state: (_, options) => ({
        disabled: Boolean(options.disabled),
        orientation: options.orientation as ToolbarOrientation,
      }),
    }),
    group: slot({
      props: {
        disabled: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Disables the buttons and inputs in the group. Links remain usable.',
        }),
      },
      attrs: {
        role: 'group',
        'data-disabled': (_, options, props) => on(options.disabled || props.disabled),
        'data-orientation': (_, options) => options.orientation,
      },
      state: (_, options, props) => ({
        disabled: Boolean(options.disabled || props.disabled),
        orientation: options.orientation as ToolbarOrientation,
      }),
    }),
    button: slot({
      props: buttonProps,
      attrs: {
        ...itemAttrs,
        'aria-disabled': (state, options, props) => {
          const disabled = isToolbarItemDisabled(state, options, props)
          if (props.nativeButton) return isFocusable(props) ? String(disabled) : undefined
          return disabled ? 'true' : undefined
        },
      },
      bind: keepEnabled,
      state: itemState,
    }),
    input: slot({
      props: itemProps,
      attrs: {
        ...itemAttrs,
        'aria-disabled': (state, options, props) =>
          isToolbarItemDisabled(state, options, props) ? 'true' : undefined,
      },
      live: {
        disabled: (state, options, props) =>
          on(isToolbarItemDisabled(state, options, props) && !isFocusable(props)),
      },
      bind(el, part) {
        if (el.tagName !== 'INPUT') return
        const input = el as HTMLInputElement
        let madeReadOnly = false
        const sync = () => {
          if (
            isToolbarItemDisabled(part.state, part.options, part.props) &&
            isFocusable(part.props)
          ) {
            if (!input.readOnly) {
              input.readOnly = true
              madeReadOnly = true
            }
          } else if (madeReadOnly) {
            input.readOnly = false
            madeReadOnly = false
          }
        }
        const stopRoot = part.api.watchDisabled(sync)
        const stop = part.watchProps?.(sync)
        return () => {
          stopRoot()
          stop?.()
          if (madeReadOnly) input.readOnly = false
        }
      },
      on: {
        click: preventWhenDisabled,
        pointerdown: preventWhenDisabled,
        keydown(event, part) {
          if (
            isToolbarItemDisabled(part.state, part.options, part.props) &&
            isFocusable(part.props) &&
            event.key !== 'Tab'
          )
            event.preventDefault()
        },
      },
      state: itemState,
    }),
    link: slot({
      props: { key, groupDisabled },
      attrs: {
        tabindex: tabIndexOf,
        'data-orientation': (_, options) => options.orientation,
      },
      state: (_, options) => ({ orientation: options.orientation as ToolbarOrientation }),
    }),
    separator: slot({
      props: {
        orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'], {
          doc: "The orientation of the separator. Defaults to the opposite of the toolbar's\norientation, so a horizontal toolbar renders vertical separators.",
        }),
      },
      attrs: {
        role: 'separator',
        'aria-orientation': (_, options, props) => separatorOrientation(options, props),
        'data-orientation': (_, options, props) => separatorOrientation(options, props),
      },
      state: (_, options, props) => ({ orientation: separatorOrientation(options, props) }),
    }),
  }),
})

function separatorOrientation(
  options: ToolbarFlags,
  props: { orientation?: ToolbarOrientation | undefined },
): ToolbarOrientation {
  return props.orientation ?? getToolbarSeparatorOrientation(options.orientation)
}

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const toolbarTags = {
  root: 'div',
  group: 'div',
  button: 'button',
  input: 'input',
  link: 'a',
  separator: 'div',
} as const

const ORIENTATION = 'Indicates the orientation of the toolbar.'
const SEPARATOR_STATE = {
  className: { type: 'string | ((state: SeparatorState) => string | undefined)' },
  style: {
    type: 'React.CSSProperties | ((state: SeparatorState) => React.CSSProperties | undefined)',
  },
  render: {
    type: 'React.ReactElement<unknown, string | React.JSXElementConstructor<any>> | ComponentRenderFn<HTMLProps, SeparatorState>',
  },
}

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const toolbarDocs = {
  component: 'Toolbar',
  source: 'packages/ui-dom/src/toolbar.ts',
  parts: {
    Button: {
      slot: 'button',
      export: 'ToolbarButton',
      description:
        'A button that can be used as-is or as a trigger for other components.\nRenders a `<button>` element.',
      attributes: {
        'data-disabled': 'Present when the button is disabled.',
        'data-orientation': ORIENTATION,
        'data-focusable': 'Present when the button remains focusable when disabled.',
      },
    },
    Group: {
      slot: 'group',
      export: 'ToolbarGroup',
      description: 'Groups several toolbar items or toggles.\nRenders a `<div>` element.',
      attributes: {
        'data-disabled': 'Present when the group is disabled.',
        'data-orientation': ORIENTATION,
      },
    },
    Input: {
      slot: 'input',
      export: 'ToolbarInput',
      description:
        'A native input element that integrates with Toolbar keyboard navigation.\nRenders an `<input>` element.',
      props: {
        defaultValue: { type: 'string | number | readonly string[]', description: '' },
      },
      attributes: {
        'data-disabled': 'Present when the input is disabled.',
        'data-orientation': ORIENTATION,
        'data-focusable': 'Present when the input remains focusable when disabled.',
      },
    },
    Link: {
      slot: 'link',
      export: 'ToolbarLink',
      description: 'A link component.\nRenders an `<a>` element.',
      props: {
        render: {
          type: 'React.ReactElement<unknown, string | React.JSXElementConstructor<any>> | ComponentRenderFn<React.DetailedHTMLProps<React.AnchorHTMLAttributes<HTMLAnchorElement>, HTMLAnchorElement>, ToolbarLinkState>',
        },
      },
      attributes: { 'data-orientation': ORIENTATION },
    },
    Root: {
      slot: 'root',
      export: 'ToolbarRoot',
      description:
        'A container for grouping a set of controls, such as buttons, toggle groups, or menus.\nRenders a `<div>` element.',
      options: true,
      props: { orientation: { type: 'Orientation' } },
      attributes: {
        'data-disabled': 'Present when the toolbar is disabled.',
        'data-orientation': ORIENTATION,
      },
    },
    Separator: {
      slot: 'separator',
      export: 'ToolbarSeparator',
      description: 'A separator element accessible to screen readers.\nRenders a `<div>` element.',
      props: { orientation: { type: 'Orientation' }, ...SEPARATOR_STATE },
      attributes: {
        'data-orientation':
          'Indicates the orientation of the separator, which is perpendicular to the toolbar.',
      },
    },
  },
}

export const toolbarTree: PartTree = {
  component: 'Toolbar',
  root: {
    part: 'Root',
    options: true,
    children: [
      {
        part: 'Button',
        bind: { disabled: 'itemDisabled', focusableWhenDisabled: 'focusableWhenDisabled' },
        children: ['Bold'],
      },
      {
        part: 'Group',
        bind: { disabled: 'groupDisabled' },
        children: [
          { part: 'Button', children: ['Left'] },
          { part: 'Input', props: { defaultValue: '10', 'aria-label': 'Size' } },
        ],
      },
      { part: 'Separator' },
      { part: 'Link', props: { href: '#help' }, children: ['Help'] },
    ],
  },
}
