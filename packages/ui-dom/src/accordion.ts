import { warn } from '@hamur/ui-utils/warn'
import {
  ACCORDION_PANEL_HEIGHT_VAR,
  ACCORDION_PANEL_WIDTH_VAR,
  createChangeEventDetails,
  getNextAccordionValue,
  isKeepMountedIgnored,
  REASONS,
} from '@hamur/ui-core'
import type { AccordionChangeEventDetails, AccordionValue } from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  linked,
  opt,
  pressable,
  ref,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Context,
  Linked,
  PartContext,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import {
  collapsibleApi,
  collapsiblePanelState,
  getPanelAnimationOverride,
  panelRenderOf,
  panelSizeOf,
} from './collapsible'
import type { CollapsibleApi, CollapsibleKind, CollapsibleRenderer } from './collapsible'
import { CompositeListController } from './popups/compositeList'
import type { PartTree } from '@hamur/ui-core/primitive/index'

type Reason = typeof REASONS.triggerPress | typeof REASONS.none
const EMPTY_VALUE: AccordionValue = Object.freeze([]) as never
const EMPTY_INDEX: ReadonlyMap<Element, number> = new Map()

const accordionOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<AccordionValue, Reason>({
    controlled: true,
    default: EMPTY_VALUE,
    reasons: [REASONS.triggerPress, REASONS.none],
    doc: 'The controlled value of the item(s) that should be expanded.',
  }),
  hiddenUntilFound: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: "Allows the browser's built-in page search to find and expand the panel contents.",
  }),
  // No default: an explicit `false` beside `hiddenUntilFound` is warned about.
  keepMounted: /* @__PURE__ */ opt.boolean({
    doc: 'Whether to keep the element in the DOM while the panel is closed.',
  }),
  loopFocus: /* @__PURE__ */ opt.boolean({
    doc: 'Deprecated: no longer affects keyboard focus behavior.',
  }),
  multiple: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether multiple items can be open at the same time.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'], {
    default: 'vertical',
    doc: 'Deprecated: no longer affects keyboard focus behavior.',
  }),
})

export interface AccordionView {
  readonly value: AccordionValue
  /** Each item's index among the items, by the item's element. */
  readonly itemIndex: ReadonlyMap<Element, number>
}

export interface AccordionApi {
  /**
   * An item's change, with the item's details: `onValueChange`, then, unless canceled,
   * `beforeWrite` (only while uncontrolled) and the write.
   */
  setItemOpen(
    itemValue: unknown,
    open: boolean,
    details: AccordionChangeEventDetails,
    beforeWrite: (() => void) | undefined,
  ): boolean
  /** An item's element, which takes its index in document order; returns the release. */
  registerItem(element: Element): () => void
  /** The root's element (its `bind`); returns the detach. */
  attachRoot(): () => void
}

interface AccordionRuntime {
  set: (key: string, value: unknown) => void
  readonly items: CompositeListController
}

const runtimes = new WeakMap<AnyInstance, AccordionRuntime>()
/** The root's item list, kept across a rebuilt api (StrictMode). */
function runtimeOf(instance: AnyInstance) {
  let runtime = runtimes.get(instance)
  if (runtime) return runtime
  const elements = { current: [] as Array<HTMLElement | null> }
  const items: CompositeListController = new CompositeListController({
    getElementsRef: () => elements,
    onMapChange: (map) => {
      const index = new Map<Element, number>()
      for (const [element, entry] of map) index.set(element, entry.index)
      kept.set('itemIndex', index)
    },
    requestFlush: () => items.flushIfDirty(),
  })
  const kept: AccordionRuntime = { set: () => {}, items }
  runtimes.set(instance, (runtime = kept))
  return runtime
}

const on = (flag: unknown) => (flag ? '' : undefined)

/**
 * Accordion as a primitive (01 · The primitive): the root of the items, whose `value` holds the
 * open items' values. Each Accordion.Item is an `accordionItemPrimitive` instance linked to it,
 * which reads its value, flags and the item's index from it. No roving focus: upstream dropped the
 * arrow keys after w3c/aria-practices#3434, so `orientation` and `loopFocus` are accepted and
 * change nothing but `data-orientation`.
 */
export const accordionPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'accordion',
  options: accordionOptions,
  state: () => ({ itemIndex: EMPTY_INDEX }),
  api: (context): AccordionApi => {
    const runtime = runtimeOf(context.instance)
    runtime.set = context.set as AccordionRuntime['set']
    return {
      setItemOpen(itemValue, open, details, beforeWrite) {
        const value = (context.state as unknown as AccordionView).value
        const next = getNextAccordionValue({
          multiple: context.options.multiple,
          value,
          itemValue,
          nextOpen: open,
        })
        return context.change('value', next, {
          reason: details.reason as Reason,
          shared: details as never,
          beforeWrite: context.options.value === undefined ? beforeWrite : undefined,
        })
      },
      registerItem(element) {
        runtime.items.register(element, {
          metadata: null,
          index: null,
          label: undefined,
          textRef: undefined,
        })
        return () => runtime.items.unregister(element)
      },
      attachRoot() {
        runtime.items.mount()
        return () => runtime.items.unmount()
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        'data-disabled': (_, options) => on(options.disabled),
        'data-orientation': (_, options) => options.orientation,
      },
      bind: (_, { api, options }) => {
        if (
          process.env.NODE_ENV !== 'production' &&
          isKeepMountedIgnored(options.hiddenUntilFound, options.keepMounted)
        ) {
          warn(
            'The `keepMounted={false}` prop on `Accordion.Root` is ignored when `hiddenUntilFound` is enabled, since panels must remain mounted while closed.',
          )
        }
        return api.attachRoot()
      },
      state: (state, options) => ({
        value: state.value,
        disabled: options.disabled,
        orientation: options.orientation,
      }),
    }),
  }),
})

const itemOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<unknown>({
    doc: 'A unique value that identifies this accordion item.',
  }),
  onOpenChange: /* @__PURE__ */ opt.callback<
    (open: boolean, details: AccordionChangeEventDetails) => void
  >({ doc: 'Event handler called when the panel is opened or closed.' }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  /** The enclosing Accordion.Root's instance, which the item reads when it is made. */
  root: /* @__PURE__ */ opt.value<AnyInstance | undefined>({ internal: true }),
  renderer: /* @__PURE__ */ opt.value<CollapsibleRenderer | undefined>(),
})

type ItemFlags = ResolvedOptions<typeof itemOptions>
type RootLink = Linked<typeof accordionPrimitive>
export interface ItemView {
  readonly root: RootLink | undefined
  readonly element: Element | undefined
  readonly mounted: boolean
}
interface ItemProps {
  disabled?: boolean | undefined
  nativeButton?: boolean | undefined
  hiddenUntilFound?: boolean | undefined
  keepMounted?: boolean | undefined
}

const rootValue = (root: RootLink | undefined) =>
  (root?.state as AccordionView | undefined)?.value ?? EMPTY_VALUE
const isOpen = (state: ItemView, options: ItemFlags) =>
  rootValue(state.root).includes(options.value)
const isItemDisabled = (state: ItemView, options: ItemFlags) =>
  Boolean(options.disabled || state.root?.options.disabled)
const isTriggerDisabled = (state: ItemView, options: ItemFlags, props: ItemProps) =>
  Boolean(props.disabled) || isItemDisabled(state, options)
const panelFlags = (state: ItemView, props: ItemProps) => ({
  hiddenUntilFound: props.hiddenUntilFound ?? state.root?.options.hiddenUntilFound,
  keepMounted: props.keepMounted ?? state.root?.options.keepMounted,
})

const ITEM: CollapsibleKind = {
  open: isOpen,
  flags: (state, _, props) => panelFlags(state, props),
  uncontrolled: (context) => (context.state as ItemView).root?.options.value === undefined,
  change(context: Context<typeof itemOptions, {}>, open, reason, event, beforeWrite) {
    const { root } = context.state as unknown as ItemView
    const details = createChangeEventDetails(reason, event) as AccordionChangeEventDetails
    context.options.onOpenChange?.(open, details)
    if (details.isCanceled || !root) return false
    return (root.instance.api as AccordionApi).setItemOpen(
      context.options.value,
      open,
      details,
      beforeWrite,
    )
  },
  warn(state, _, props) {
    if (process.env.NODE_ENV === 'production') return
    if (isKeepMountedIgnored(panelFlags(state, props).hiddenUntilFound, props.keepMounted)) {
      warn(
        'The `keepMounted={false}` prop on an `Accordion.Panel` is ignored when `hiddenUntilFound` is enabled on the panel or root, since the panel must remain mounted while closed.',
      )
    }
  },
}

const itemIndex = (state: ItemView) =>
  (state.element &&
    (state.root?.state as AccordionView | undefined)?.itemIndex.get(state.element)) ??
  -1
const itemAttrs = {
  'data-disabled': (state: ItemView, options: ItemFlags) => on(isItemDisabled(state, options)),
  'data-orientation': (state: ItemView) => state.root?.options.orientation,
  'data-hidden': (state: ItemView, options: ItemFlags) =>
    on(!isOpen(state, options) && !state.mounted),
  'data-index': (state: ItemView) => String(itemIndex(state)),
  'data-open': (state: ItemView, options: ItemFlags) => on(isOpen(state, options)),
  'data-closed': (state: ItemView, options: ItemFlags) => on(!isOpen(state, options)),
}
const itemState = (state: ItemView, options: ItemFlags) => ({
  value: rootValue(state.root),
  disabled: isItemDisabled(state, options),
  orientation: state.root?.options.orientation,
  hidden: !isOpen(state, options) && !state.mounted,
  index: itemIndex(state),
  open: isOpen(state, options),
})

export interface AccordionItemApi extends CollapsibleApi {
  /** The item's element (its `bind`): registers it with the root; returns the detach. */
  attachItem(element: Element, part: PartContext): () => void
}

const itemApi = /* @__PURE__ */ collapsibleApi(ITEM)
const itemCapability = {
  name: 'collapsible',
  capability: { name: 'collapsible', slots: ['panel'] },
}

/**
 * An Accordion.Item as a primitive: the item (`root`), its header, its trigger and its panel, a
 * Collapsible whose `open` is whether the root's `value` holds the item's `value`. A press runs
 * the item's `onOpenChange`, then the root's `onValueChange` with the same details (canceling
 * either keeps the value). The panel is the `collapsible` capability's slot, Collapsible's runtime
 * (`collapsibleApi`), and exposes its size as `--accordion-panel-height` and
 * `--accordion-panel-width`. The renderer gives the item its root's instance (`root`) and, when
 * the author gives no `value`, a generated one.
 */
export const accordionItemPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'accordion-item',
  options: itemOptions,
  uses: [
    itemCapability,
    /* @__PURE__ */ pressable({
      slot: 'trigger',
      disabled: isTriggerDisabled,
      native: (_: unknown, props: ItemProps) => props.nativeButton ?? true,
    }),
  ],
  state: (options: ItemFlags) => ({
    root: {
      ...linked<typeof accordionPrimitive>(),
      initial: options.root,
    } as unknown as ReturnType<typeof linked<typeof accordionPrimitive>>,
    element: undefined as Element | undefined,
    ...collapsiblePanelState(rootValue(options.root as never).includes(options.value)),
  }),
  api: (context): AccordionItemApi => {
    const api = itemApi(context)
    const set = context.set as (key: string, value: unknown) => void
    return {
      ...api,
      attachItem(element, part) {
        const state = context.state as unknown as ItemView
        set('element', element)
        const stopRoot = api.attachRoot(element, part)
        const release =
          state.root && (state.root.instance.api as AccordionApi).registerItem(element)
        return () => {
          stopRoot()
          release?.()
          if (state.element === element) set('element', undefined)
        }
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: itemAttrs,
      bind: (el, part) => part.api.attachItem(el, part),
      state: itemState,
    }),
    header: slot({ attrs: itemAttrs, state: itemState }),
    trigger: slot({
      props: {
        disabled: /* @__PURE__ */ opt.boolean({
          doc: 'Whether the component should ignore user interaction.',
        }),
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
        }),
      },
      attrs: {
        'data-disabled': (state, options, props) => on(isTriggerDisabled(state, options, props)),
        'data-orientation': itemAttrs['data-orientation'],
        'data-hidden': itemAttrs['data-hidden'],
        'data-index': itemAttrs['data-index'],
        'data-panel-open': itemAttrs['data-open'],
        'aria-controls': ref('panel', undefined, (state, options) => isOpen(state, options)),
        'aria-expanded': (state, options) => String(isOpen(state, options)),
      },
      // A slot event, so the author's `onMouseUp` may call `preventBaseUIHandler()` as upstream's.
      on: { mouseup: () => {} },
      press: ({ api, state, options, props }, event) => {
        if (!isTriggerDisabled(state, options, props)) api.toggle(event)
      },
      state: (state, options, props) => ({
        ...itemState(state, options),
        disabled: isTriggerDisabled(state, options, props),
      }),
    }),
    panel: slot({
      props: {
        // No defaults: an unset flag takes the root's.
        hiddenUntilFound: /* @__PURE__ */ opt.boolean({
          doc: "Allows the browser's built-in page search to find and expand the panel contents.",
        }),
        keepMounted: /* @__PURE__ */ opt.boolean({
          doc: 'Whether to keep the element in the DOM while the panel is closed.',
        }),
      },
      attrs: {
        ...itemAttrs,
        role: 'region',
        'aria-labelledby': ref('trigger'),
        'data-starting-style': (state, options, props) => {
          const render = panelRenderOf(ITEM, state, options, props)
          return on(
            render.transitionStatus === 'starting' || render.shouldPersistHiddenTransitionStyles,
          )
        },
        'data-ending-style': (state, options, props) =>
          on(panelRenderOf(ITEM, state, options, props).transitionStatus === 'ending'),
        hidden: (state, options, props) => on(panelRenderOf(ITEM, state, options, props).hidden),
        style: (state, options, props) => {
          const { dimensions } = panelRenderOf(ITEM, state, options, props)
          return (
            `${ACCORDION_PANEL_HEIGHT_VAR}:${panelSizeOf(dimensions.height)};` +
            `${ACCORDION_PANEL_WIDTH_VAR}:${panelSizeOf(dimensions.width)}`
          )
        },
      },
      present: (state, options, props) => panelRenderOf(ITEM, state, options, props).shouldRender,
      bind: (el, part) => part.api.attachPanel(el as HTMLElement, part),
      state: (state, options, props) => ({
        ...itemState(state, options),
        transitionStatus: panelRenderOf(ITEM, state, options, props).transitionStatus,
      }),
    }),
  }),
})

/** The panel's `animation-name: none`, as Collapsible's: a renderer writes it after the author's style. */
export const getAccordionPanelAnimationOverride = (instance: AnyInstance) =>
  getPanelAnimationOverride(ITEM, instance)

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const accordionTags = { root: 'div' } as const
export const accordionItemTags = {
  root: 'div',
  header: 'h3',
  trigger: 'button',
  panel: 'div',
} as const

const ITEM_ATTRIBUTES = {
  'data-index': 'Indicates the index of the accordion item.',
  'data-disabled': 'Present when the accordion item is disabled.',
  'data-open': 'Present when the accordion item is open.',
}
const HIDDEN_UNTIL_FOUND =
  'Allows the browser\'s built-in page search to find and expand the panel contents.\n\nOverrides the `keepMounted` prop and uses `hidden="until-found"`\nto hide the element without removing it from the DOM.'
const KEEP_MOUNTED =
  'Whether to keep the element in the DOM while the panel is closed.\nThis prop is ignored when `hiddenUntilFound` is used.'
const ROOT_STATE = 'AccordionRoot.State<TValue>'
const DEPRECATED =
  'Deprecated following the [APG guidance update](https://github.com/w3c/aria-practices/pull/3434)\nto remove roving focus.\n\nThis prop no longer affects keyboard focus behavior.'

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const accordionDocs = {
  component: 'Accordion',
  source: 'packages/ui-dom/src/accordion.ts',
  parts: {
    Header: {
      slot: 'header',
      primitive: accordionItemPrimitive,
      export: 'AccordionHeader',
      description: 'A heading that labels the corresponding panel.\nRenders an `<h3>` element.',
      attributes: ITEM_ATTRIBUTES,
      internal: ['data-orientation', 'data-hidden', 'data-closed'],
    },
    Item: {
      slot: 'root',
      primitive: accordionItemPrimitive,
      export: 'AccordionItem',
      description:
        'Groups an accordion header with the corresponding panel.\nRenders a `<div>` element.',
      options: true,
      attributes: ITEM_ATTRIBUTES,
      internal: ['data-orientation', 'data-hidden', 'data-closed'],
      props: {
        value: {
          type: 'any',
          description:
            'A unique value that identifies this accordion item.\nIf no value is provided, a unique ID will be generated automatically.\nUse when controlling the accordion programmatically, or to set an initial\nopen state.',
        },
        onOpenChange: {
          type: '((open: boolean, eventDetails: AccordionItemChangeEventDetails) => void)',
        },
      },
    },
    Panel: {
      slot: 'panel',
      primitive: accordionItemPrimitive,
      export: 'AccordionPanel',
      description:
        'A collapsible panel with the accordion item contents.\nRenders a `<div>` element.',
      attributes: {
        'data-index': 'Indicates the index of the accordion item.',
        'data-open': 'Present when the accordion panel is open.',
        'data-orientation': 'Indicates the orientation of the accordion.',
        'data-disabled': 'Present when the accordion item is disabled.',
        'data-starting-style': 'Present when the panel begins animating in.',
        'data-ending-style': 'Present when the panel is animating out.',
      },
      cssVariables: {
        '--accordion-panel-height': {
          description: "The accordion panel's height.",
          type: 'number',
        },
        '--accordion-panel-width': {
          description: "The accordion panel's width.",
          type: 'number',
        },
      },
      internal: ['data-hidden', 'data-closed'],
      accepted: ['id'],
      props: {
        hiddenUntilFound: { default: 'false', description: HIDDEN_UNTIL_FOUND },
        keepMounted: { default: 'false', description: KEEP_MOUNTED },
      },
    },
    Root: {
      slot: 'root',
      export: 'AccordionRoot',
      description: 'Groups all parts of the accordion.\nRenders a `<div>` element.',
      options: true,
      attributes: {
        'data-disabled': 'Present when the accordion is disabled.',
        'data-orientation': 'Indicates the orientation of the accordion.',
      },
      props: {
        defaultValue: {
          type: 'AccordionValue<TValue>',
          default: null,
          description:
            'The uncontrolled value of the item(s) that should be initially expanded.\n\nTo render a controlled accordion, use the `value` prop instead.',
        },
        value: {
          type: 'AccordionValue<TValue>',
          description:
            'The controlled value of the item(s) that should be expanded.\n\nTo render an uncontrolled accordion, use the `defaultValue` prop instead.',
        },
        onValueChange: {
          type: '((value: AccordionValue<TValue>, eventDetails: AccordionRootChangeEventDetails) => void)',
          description:
            'Event handler called when an accordion item is expanded or collapsed.\nProvides the new value as an argument.',
        },
        hiddenUntilFound: { description: HIDDEN_UNTIL_FOUND },
        keepMounted: { default: 'false', description: KEEP_MOUNTED },
        loopFocus: { description: DEPRECATED },
        orientation: { type: 'Orientation', description: DEPRECATED },
        className: { type: `string | ((state: ${ROOT_STATE}) => string | undefined)` },
        style: {
          type: `React.CSSProperties | ((state: ${ROOT_STATE}) => React.CSSProperties | undefined)`,
        },
        render: {
          type: `React.ReactElement<unknown, string | React.JSXElementConstructor<any>> | ComponentRenderFn<HTMLProps, ${ROOT_STATE}>`,
        },
      },
    },
    Trigger: {
      slot: 'trigger',
      primitive: accordionItemPrimitive,
      export: 'AccordionTrigger',
      description:
        'A button that opens and closes the corresponding panel.\nRenders a `<button>` element.',
      attributes: {
        'data-index': 'Indicates the index of the accordion item.',
        'data-panel-open': 'Present when the accordion panel is open.',
        'data-disabled': 'Present when the trigger or its accordion item is disabled.',
      },
      internal: ['data-orientation', 'data-hidden'],
      accepted: ['disabled', 'id'],
      props: {
        nativeButton: {
          description:
            'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
        },
      },
      omit: ['disabled'],
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const accordionSamples = {
  value: [[], ['a'], ['a', 'b']],
  defaultValue: [undefined, ['b']],
}

export const accordionTree: PartTree = {
  component: 'Accordion',
  root: {
    part: 'Root',
    options: true,
    bind: { keepMounted: { when: 'keepMounted', value: true } },
    children: [
      {
        part: 'Item',
        props: { value: 'a' },
        children: [
          { part: 'Header', children: [{ part: 'Trigger', children: ['A'] }] },
          { part: 'Panel', children: ['Panel A'] },
        ],
      },
      {
        part: 'Item',
        props: { value: 'b' },
        bind: { disabled: 'itemDisabled' },
        children: [
          { part: 'Header', children: [{ part: 'Trigger', children: ['B'] }] },
          { part: 'Panel', children: ['Panel B'] },
        ],
      },
    ],
  },
}
