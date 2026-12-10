import { computed, defineComponent, h, inject } from 'vue'
import type { ComputedRef, PropType } from 'vue'
import type { ComponentInternalInstance } from 'vue'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import { pickerPopoverOf } from '@hamur/ui-dom/picker-primitive'
import { treeValueOf } from '@hamur/ui-dom/tree'
import type { TreeApi, TreeOptions, TreeView } from '@hamur/ui-dom/tree'
import { createVirtualizerHost, getVirtualizerValueKey } from '@hamur/ui-dom/virtualizer-host'
import { PopoverRoot, usePopoverRootContext } from '../popover'
import { instanceKey } from '../primitive'
import { useSelect } from '../primitive-form'

/** Whether the parent passed a listener for `event` (an emit has no other way to tell). */
export function hasListener(instance: ComponentInternalInstance, event: string) {
  const props = instance.vnode.props
  if (!props) {
    return false
  }
  const name = `on${event[0].toUpperCase()}${event.slice(1)}`
  const hyphenated = `on-${event.replace(/([A-Z])/g, '-$1').toLowerCase()}`
  return props[name] != null || props[hyphenated] != null
}

const hostsOf = new WeakMap<AnyInstance, Map<string, ReturnType<typeof createVirtualizerHost>>>()
const getItemKey = (row: { value: unknown }, index: number) =>
  getVirtualizerValueKey(row.value, index)

/** The Virtualizer host channel of a tree instance, under the component's name. */
export function treeHostOf(instance: AnyInstance, componentName: string) {
  let hosts = hostsOf.get(instance)
  if (!hosts) hostsOf.set(instance, (hosts = new Map()))
  let host = hosts.get(componentName)
  if (!host) {
    host = createVirtualizerHost({
      componentName,
      itemAria: 'none',
      registry: (instance.api as unknown as TreeApi).virtualizer,
      getItemKey,
    })
    hosts.set(componentName, host)
  }
  return host
}

const EMPTY_ROWS: readonly never[] = []

/** The rows a Virtualizer renders: the visible rows while one is active and `items` is given. */
export function useTreeRows(
  instance: AnyInstance,
  items: () => readonly unknown[] | undefined,
): ComputedRef<readonly { value: unknown }[]> {
  const revision = useSelect(instance, (view) => view.state.revision)
  const expanded = useSelect(instance, (view) => view.state.expanded)
  const active = useSelect(instance, (view) => view.state.hostActive)
  return computed(() => {
    void [revision.value, expanded.value]
    return active.value && items()
      ? ((instance.api as unknown as TreeApi).controller.getRows() as readonly { value: unknown }[])
      : EMPTY_ROWS
  })
}

/** The tree's value as its parts read it. */
export const useTreeValue = (instance: AnyInstance) =>
  useSelect(instance, (view) => treeValueOf(view.state as TreeView, view.options as TreeOptions))

/** The Popover's open state and store, as the options a popup-owning Root reads (in its `before`). */
export function usePopoverOptions() {
  const store = usePopoverRootContext()
  const open = store.use('open')
  const popover = pickerPopoverOf(store)
  return () => ({ open: open.value, popover })
}

/** What the Root keeps for the Popover's handlers: the instance, once its Root has made it. */
const Capture = /* @__PURE__ */ defineComponent({
  name: 'PopoverRootCapture',
  props: {
    primitive: { type: Object as PropType<Primitive>, required: true },
    holder: { type: Object as PropType<{ instance: AnyInstance | null }>, required: true },
  },
  setup(props, { slots }) {
    props.holder.instance = inject<AnyInstance | null>(instanceKey(props.primitive), null)
    return () => slots.default?.()
  },
})

/**
 * What the Root of a primitive that owns a popup renders (its `setup` returns it): the Popover's
 * Root, which owns the open state, around the primitive's Root `Inner`, which renders no element
 * of its own. The Popover's props are the component's own; every other prop and listener goes to
 * `Inner`. `api.openChange` runs around `onOpenChange`.
 */
export function popoverRoot(
  primitive: Primitive,
  Inner: unknown,
  props: Record<string, any>,
  attrs: Record<string, unknown>,
  slots: Record<string, any>,
) {
  const holder: { instance: AnyInstance | null } = { instance: null }
  const handleOpenChange = (open: boolean, details: any) => {
    const api = holder.instance?.api as
      | { openChange(open: boolean, details: any, notify?: (...args: any[]) => void): void }
      | undefined
    if (api) api.openChange(open, details, props.onOpenChange)
    else props.onOpenChange?.(open, details)
  }
  return () => {
    const {
      open,
      defaultOpen,
      modal,
      actionsRef,
      onOpenChangeComplete,
      onOpenChange: _,
      ...own
    } = props
    const { 'onUpdate:open': update, 'onUpdate:openOnce': updateOnce, ...rest } = attrs
    return h(
      PopoverRoot as any,
      {
        open,
        defaultOpen,
        modal,
        actionsRef,
        onOpenChange: handleOpenChange,
        onOpenChangeComplete,
        'onUpdate:open': update,
        'onUpdate:openOnce': updateOnce,
      },
      {
        default: () =>
          h(
            Inner as any,
            { ...own, ...rest },
            {
              default: () => h(Capture, { primitive, holder }, slots),
            },
          ),
      },
    )
  }
}
