import {
  createComponent,
  createContext,
  createEffect,
  createRenderEffect,
  createSignal,
  merge,
  omit,
  untrack,
  useContext,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { isServer } from '@solidjs/web'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import { PickerFieldLink, pickerModel } from '@hamur/ui-dom/picker-primitive'
import type { PickerApi, PickerPopover } from '@hamur/ui-dom/picker-primitive'
import { fieldStateOf } from '@hamur/ui-dom/primitive/fieldControl'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import { useDirection } from './direction'
import { useFieldsetContext } from '../fieldset/context'
import { PopoverRoot } from '../popover/PopoverRoot'
import { usePopoverRootContext } from '../popover/context'
import type { PopoverStore } from '../popover/context'
import { useFieldContext, useFormContext, useLabelableContext } from './field'
import { useBaseUiId } from './ids'
import { createParts, instanceContext, useSelect } from './primitive'
import type { RootCapability } from './primitive'

/**
 * The instance of the picker the parts are placed in. The six pickers share their parts, so the
 * six Roots provide it.
 */
export const PickerContext = createContext<AnyInstance | null>(null)

export function usePickerInstance() {
  const instance = useContext(PickerContext)
  if (!instance) {
    throw new Error(
      'Base UI: DatePickerRootContext is missing. DatePicker parts must be placed within <DatePicker.Root> or <DateRangePicker.Root>.',
    )
  }
  return instance
}

export const pickerApi = (instance: AnyInstance) => instance.api as unknown as PickerApi

export const selectPickerModel = (state: unknown, options: unknown) => pickerModel(state, options)

/**
 * An object that reads `read()` through getters, one per key of its first value: the props a
 * primitive helper gives, followed as the instance changes.
 */
export function follow<T extends Record<string, unknown>>(read: () => T): T {
  const out = {} as T
  for (const key of Object.keys(untrack(read))) {
    Object.defineProperty(out, key, { enumerable: true, get: () => read()[key] })
  }
  return out
}

/** The Root's Field side: the Field's state for every kind, a range's registration. */
const pickerCapability: RootCapability = (instance, options, props) => {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetContext()
  const model = useSelect(instance, selectPickerModel)
  const link = new PickerFieldLink(instance)
  const id = useBaseUiId(() => undefined)
  const input = {
    get id() {
      return id()
    },
    field,
    form,
    labelable,
    scope: undefined,
    get legendId() {
      return fieldset?.legendId
    },
  } as unknown as GroupFieldInput
  const describedBy = () => labelable.getDescriptionProps({})['aria-describedby']
  const write = () => untrack(() => link.write(input))
  write()
  createRenderEffect(
    () =>
      [
        fieldStateOf(field, input.id, undefined),
        labelable.labelId,
        describedBy(),
        input.legendId,
      ] as const,
    write,
    { defer: true },
  )
  createEffect(
    () =>
      [
        model(),
        input.id,
        options.name,
        options.disabled,
        field.name,
        field.disabled,
        labelable.labelId,
        describedBy(),
        input.legendId,
      ] as const,
    () => untrack(() => link.sync(input)),
  )
  return { props }
}

export interface PopoverBridge {
  readonly store: PopoverStore<any>
  readonly open: () => boolean
}

/** Where the Popover's store is found once its root renders (`PopoverBridgeSlot`). */
export interface PopoverLink {
  store?: PopoverStore<any> | undefined
}

/** The picker's view of the Popover around it, which exists from the picker's first render. */
export function linkedPopover(link: PopoverLink): PickerPopover {
  return {
    getPopup: () => link.store?.context.popupRef.current ?? null,
    setOpen: (open, details) => link.store?.setOpen(open, details as never),
    get inside() {
      return link.store?.context.insideElements as Set<Element> | undefined
    },
  }
}

/**
 * Hands the Popover's store and open state, which only a component inside `Popover.Root` can read,
 * to the picker around it. The picker's instance stays outside the Popover, whose children are
 * resolved again when it opens.
 */
export function PopoverBridgeSlot(host: {
  link: PopoverLink
  set: (bridge: PopoverBridge) => void
}) {
  const store = usePopoverRootContext()
  host.link.store = store
  if (!isServer) host.set({ store, open: store.use<boolean>('open') })
  return null
}

/** The option the Popover gives the picker: its open state. */
export function popoverOptions(props: Record<string, unknown>) {
  const read = props.bridge as () => PopoverBridge | undefined
  return () => {
    const bridge = read()
    return { open: bridge ? bridge.open() : Boolean(props.initialOpen) }
  }
}

export const POPOVER_OWN = [
  'open',
  'defaultOpen',
  'onOpenChange',
  'onOpenChangeComplete',
  'actionsRef',
  'modal',
] as const

const roots = new Map<Primitive, (props: Record<string, unknown>) => JSX.Element>()

export interface PopoverRootHooks {
  /** The Root's Field side and what renders after it; the pickers' by default. */
  capability?: RootCapability
  /** The context the instance is provided under, for the parts of a primitive it builds on. */
  provider?: typeof PickerContext | false
  /** The Popover's `modal` when the author gives none. */
  modal?: boolean | 'trap-focus'
  /** Whether the primitive takes the text direction. */
  direction?: boolean
}

/** The Root of a primitive inside the Popover's root, which owns the open state. */
export function createPickerRoot(primitive: Primitive, hooks: PopoverRootHooks = {}) {
  let root = roots.get(primitive)
  if (root) return root
  const capability = hooks.capability ?? pickerCapability
  const { Root } = createParts(
    primitive,
    {} as never,
    (instance, options, props) => {
      const holder = props.instanceRef as { current: AnyInstance | null } | undefined
      if (holder) holder.current = instance
      return capability(instance, options, props)
    },
    hooks.direction
      ? (props) => {
          const direction = useDirection()
          const open = popoverOptions(props)
          return () => ({ ...open(), direction: direction() })
        }
      : popoverOptions,
  ) as unknown as {
    Root: (props: Record<string, unknown>) => JSX.Element
  }
  const Context = instanceContext(primitive)

  function Provide(host: { children?: JSX.Element }) {
    const instance = useContext(Context)
    if (hooks.provider === false) return host.children
    return createComponent(hooks.provider ?? PickerContext, {
      value: instance,
      get children() {
        return host.children
      },
    })
  }

  root = (props: Record<string, unknown>) => {
    const holder: { current: AnyInstance | null } = { current: null }
    const [bridge, setBridge] = createSignal<PopoverBridge | undefined>(undefined, {
      ownedWrite: true,
    })
    const rest = omit(props, ...POPOVER_OWN)
    const link: PopoverLink = {}
    return createComponent(
      Root,
      merge(rest, {
        bridge,
        popover: linkedPopover(link),
        get initialOpen() {
          return Boolean(props.open ?? props.defaultOpen ?? false)
        },
        instanceRef: holder,
        get children() {
          return createComponent(Provide, {
            get children() {
              return createComponent(PopoverRoot, {
                get open() {
                  return props.open as boolean | undefined
                },
                get defaultOpen() {
                  return props.defaultOpen as boolean | undefined
                },
                onOpenChange(next: boolean, details: any) {
                  const instance = holder.current
                  const notify = props.onOpenChange as
                    | ((open: boolean, details: any) => void)
                    | undefined
                  if (instance) pickerApi(instance).openChange(next, details, notify)
                  else notify?.(next, details)
                },
                onOpenChangeComplete(next: boolean) {
                  const instance = holder.current
                  const notify = untrack(() => props.onOpenChangeComplete) as
                    | ((open: boolean) => void)
                    | undefined
                  const complete = instance && pickerApi(instance).openChangeComplete
                  if (complete) complete.call(instance.api, next, notify)
                  else notify?.(next)
                },
                get actionsRef() {
                  return props.actionsRef as never
                },
                get modal() {
                  return (props.modal ?? hooks.modal ?? false) as boolean | 'trap-focus'
                },
                get children() {
                  return [
                    createComponent(PopoverBridgeSlot, { link, set: setBridge }),
                    rest.children as JSX.Element,
                  ]
                },
              })
            },
          })
        },
      }) as Record<string, unknown>,
    )
  }
  roots.set(primitive, root)
  return root
}
