import { defaultItemEquality } from '@hamur/ui-core/item-equality'
import { defineOptions, definePrimitive, opt } from '@hamur/ui-core/primitive/index'
import type { ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { isElementDisabled } from '@hamur/ui-utils/isElementDisabled'
import { contains } from '@hamur/ui-utils/shadowDom'
import { createListboxEngine } from './listbox-engine'
import type { ListboxEngine } from './listbox-engine'
import { rovingFocusRoot } from './roving-focus'
import type { RovingFocusRootApi } from './roving-focus'
import { FloatingTreeStore } from './popups/floatingTree'
import { trackMenubarSubmenuOpen } from './popups/menubar'
import type { MenubarContextValue, MenubarOrientation, MenubarState } from './popups/menubar'
import type { PartChild, PartTree } from '@hamur/ui-core/primitive/index'

export type { MenubarContextValue, MenubarOrientation, MenubarState }

export const menubarOptions = /* @__PURE__ */ defineOptions({
  loopFocus: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether to loop keyboard focus back to the first item\nwhen the end of the list is reached while using the arrow keys.',
  }),
  modal: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the menubar is modal.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the whole menubar is disabled.',
  }),
  orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'], {
    default: 'horizontal',
    doc: 'The orientation of the menubar.',
  }),
})

type MenubarFlags = ResolvedOptions<typeof menubarOptions>
interface MenubarView {
  readonly hasSubmenuOpen: boolean
  readonly rootId: string | undefined
}

export interface MenubarApi extends RovingFocusRootApi {
  /** The floating tree the menubar's menus join, and the menubar's node in it. */
  readonly tree: FloatingTreeStore
  readonly nodeId: string
  /** The pointer's highlight: a hovered trigger takes focus while a menu is open. */
  readonly listbox: ListboxEngine
  /** What the menus read (`renderer.parent = { type: 'menubar', context }`), always current. */
  readonly context: MenubarContextValue
  /** A new object over `context`, for a renderer whose consumers render again on a new value. */
  snapshot(): MenubarContextValue
  /** The id of the menubar element, which its menus' popups name (`data-rootownerid`). */
  setRootId(id: string | undefined): void
}

interface Shared {
  tree: FloatingTreeStore
  nodeId: string
  listbox: ListboxEngine
  allowMouseUpTriggerRef: { current: boolean }
  element: HTMLElement | null
}

let counter = 0
// One per instance: a StrictMode destroy and keep reuses the tree its menus already joined.
const shared = new WeakMap<object, Shared>()

const flag = (value: boolean) => (value ? '' : undefined)

/** The trigger a pointer event is over, among the items of the menubar. */
function triggerAt(api: MenubarApi, target: EventTarget | null) {
  for (const element of api.roving.map.keys()) {
    if (contains(element, target as Element | null)) return element as HTMLElement
  }
  return undefined
}

/**
 * Menubar as a primitive (01 · The primitive): its menus are Menu instances whose
 * `renderer.parent` is `{ type: 'menubar', context }` (`menubarPreset`). The triggers are a
 * roving focus group (the tab stop and the arrow keys, upstream's `CompositeRoot`); the listbox
 * engine holds the highlight that follows focus and the pointer, which focuses a hovered trigger
 * while one of the menus is open.
 */
export const menubarPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'menubar',
  options: menubarOptions,
  uses: [
    /* @__PURE__ */ rovingFocusRoot({
      params: (_: MenubarView, options: MenubarFlags) => ({
        orientation: options.orientation,
        loopFocus: options.loopFocus,
        enableHomeAndEndKeys: true,
      }),
    }),
  ],
  state: () => ({ hasSubmenuOpen: false, rootId: undefined as string | undefined }),
  api: (context): Omit<MenubarApi, keyof RovingFocusRootApi> => {
    const { instance } = context
    let own = shared.get(instance)
    if (!own) {
      counter += 1
      const options = () => instance.options as unknown as MenubarFlags
      own = {
        tree: new FloatingTreeStore(),
        nodeId: `base-ui-menubar-node-${counter}`,
        allowMouseUpTriggerRef: { current: false },
        element: null,
        listbox: createListboxEngine(() => ({
          multiple: false,
          readOnly: false,
          disabled: false,
          orientation: options().orientation,
          loopFocus: options().loopFocus,
          direction: (instance.state as { rtl?: boolean }).rtl ? 'rtl' : 'ltr',
          isItemEqualToValue: defaultItemEquality,
          select: false,
          commit: () => {},
          getValue: () => undefined,
        })),
      }
      shared.set(instance, own)
    }
    const ours = own
    const view = () => instance.state as unknown as MenubarView
    const flags = () => instance.options as unknown as MenubarFlags
    const live: MenubarContextValue = {
      get modal() {
        return flags().modal
      },
      get disabled() {
        return flags().disabled
      },
      get orientation() {
        return flags().orientation as MenubarOrientation
      },
      get hasSubmenuOpen() {
        return view().hasSubmenuOpen
      },
      setHasSubmenuOpen: (open) => context.set('hasSubmenuOpen', open),
      get contentElement() {
        return ours.element
      },
      setContentElement(element) {
        ours.element = element
      },
      allowMouseUpTriggerRef: ours.allowMouseUpTriggerRef,
      get rootId() {
        return view().rootId
      },
    }
    return {
      tree: ours.tree,
      nodeId: ours.nodeId,
      listbox: ours.listbox,
      context: live,
      snapshot: () =>
        Object.defineProperties({}, Object.getOwnPropertyDescriptors(live)) as MenubarContextValue,
      setRootId: (id) => context.set('rootId', id),
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'menubar',
        id: (state) => state.rootId,
        'aria-orientation': (_, options) => options.orientation,
        'data-orientation': (_, options) => options.orientation,
        'data-modal': (_, options) => flag(options.modal),
        'data-has-submenu-open': (state) => flag(state.hasSubmenuOpen),
      },
      bind(el, part) {
        const api = part.api as unknown as MenubarApi
        const node = { id: api.nodeId, parentId: null }
        api.context.setContentElement(el as HTMLElement)
        api.tree.addNode(node)
        const stopTracking = trackMenubarSubmenuOpen(api.tree.events, api.nodeId, () => api.context)
        // The triggers register with the roving group; the listbox engine follows its items.
        const items = new Map<Element, () => void>()
        const sync = () => {
          for (const [element, release] of items) {
            if (!api.roving.map.has(element)) {
              release()
              items.delete(element)
            }
          }
          for (const element of api.roving.map.keys()) {
            if (items.has(element)) continue
            const meta = () => ({ value: element, disabled: isElementDisabled(element as never) })
            items.set(element, api.listbox.registerItem(element as HTMLElement, meta))
          }
        }
        sync()
        const stopSync = api.roving.subscribe(sync)
        return () => {
          stopSync()
          for (const release of items.values()) release()
          stopTracking()
          api.tree.removeNode(node)
          if (api.context.contentElement === el) api.context.setContentElement(null)
        }
      },
      on: {
        mousemove(event, part) {
          const api = part.api as unknown as MenubarApi
          if (!part.state.hasSubmenuOpen) return
          const trigger = triggerAt(api, event.target)
          // The trigger with the tab stop keeps its focus where it is (upstream's composite item).
          if (!trigger || api.roving.elements[api.roving.highlightedIndex] === trigger) return
          api.listbox.onItemHover(trigger, event)
        },
        focusin(event, part) {
          const api = part.api as unknown as MenubarApi
          const trigger = triggerAt(api, event.target)
          if (trigger) api.listbox.onItemFocus(trigger)
        },
        focusout(event, part) {
          ;(part.api as unknown as MenubarApi).listbox.onBlur({
            relatedTarget: event.relatedTarget,
            currentTarget: part.el,
          })
        },
      },
      state: (state, options): MenubarState => ({
        orientation: options.orientation as MenubarOrientation,
        modal: options.modal,
        hasSubmenuOpen: state.hasSubmenuOpen,
      }),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const menubarTags = { root: 'div' } as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const menubarDocs = {
  component: 'Menubar',
  source: 'packages/ui-dom/src/menubar.ts',
  parts: {
    Menubar: {
      slot: 'root',
      export: 'Menubar',
      description: 'The container for menus.',
      options: true,
      props: { orientation: { type: 'MenuRootOrientation' } },
      attributes: {
        'data-modal': 'Present when the corresponding menubar is modal.',
        'data-orientation': 'Determines the orientation of the menubar.',
        'data-has-submenu-open': 'Present when any submenu within the menubar is open.',
      },
      accepted: ['id'],
    },
  },
}

const menubarSampleItems: readonly PartChild[] = [
  { part: 'Menu.Item', children: ['Copy'] },
  { part: 'Menu.Item', props: { disabled: false }, children: ['Cut'] },
  { part: 'Menu.LinkItem', props: { href: '#paste' }, children: ['Paste'] },
  { part: 'Menu.Separator' },
  {
    part: 'Menu.Group',
    children: [
      { part: 'Menu.GroupLabel', children: ['View'] },
      {
        part: 'Menu.CheckboxItem',
        props: { defaultChecked: true },
        children: [{ part: 'Menu.CheckboxItemIndicator' }, 'Ruler'],
      },
      {
        part: 'Menu.RadioGroup',
        props: { defaultValue: 'a' },
        children: [
          {
            part: 'Menu.RadioItem',
            props: { value: 'a' },
            children: [{ part: 'Menu.RadioItemIndicator' }, 'A'],
          },
          {
            part: 'Menu.RadioItem',
            props: { value: 'b' },
            children: [{ part: 'Menu.RadioItemIndicator' }, 'B'],
          },
        ],
      },
    ],
  },
  {
    part: 'Menu.SubmenuRoot',
    children: [
      { part: 'Menu.SubmenuTrigger', children: ['More'] },
      {
        part: 'Menu.Portal',
        children: [
          {
            part: 'Menu.Positioner',
            children: [
              { part: 'Menu.Popup', children: [{ part: 'Menu.Item', children: ['Share'] }] },
            ],
          },
        ],
      },
    ],
  },
]

export const menubarTree: PartTree = {
  component: 'Menubar',
  root: {
    part: 'Menubar',
    options: true,
    children: [
      {
        part: 'Menu.Root',
        props: { disabled: false },
        bind: { defaultOpen: 'defaultOpen' },
        children: [
          { part: 'Menu.Trigger', children: ['File'] },
          {
            part: 'Menu.Portal',
            when: '!inPlace',
            children: [
              {
                part: 'Menu.Positioner',
                keep: true,
                children: [{ part: 'Menu.Popup', children: menubarSampleItems }],
              },
            ],
          },
        ],
      },
      {
        part: 'Menu.Root',
        props: { defaultOpen: false },
        bind: { disabled: 'menuDisabled' },
        children: [
          { part: 'Menu.Trigger', children: ['Edit'] },
          {
            part: 'Menu.Portal',
            when: '!inPlace',
            children: [
              {
                part: 'Menu.Positioner',
                keep: true,
                children: [{ part: 'Menu.Popup', children: menubarSampleItems }],
              },
            ],
          },
        ],
      },
    ],
  },
}
