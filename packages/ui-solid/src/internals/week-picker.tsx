import {
  createComponent,
  createContext,
  createEffect,
  createRenderEffect,
  createSignal,
  merge,
  omit,
  onCleanup,
  untrack,
  useContext,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  WeekPickerFieldLink,
  weekPickerModel,
  weekPickerPrimitive,
} from '@hamur/ui-dom/week-picker'
import type { WeekPickerApi } from '@hamur/ui-dom/week-picker'
import { fieldStateOf } from '@hamur/ui-dom/primitive/fieldControl'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import { PopoverRoot } from '../popover/PopoverRoot'
import { useFieldContext, useFormContext, useLabelableContext } from './field'
import { useBaseUiId } from './ids'
import { PopoverBridgeSlot, POPOVER_OWN, linkedPopover, popoverOptions } from './picker'
import type { PopoverBridge, PopoverLink } from './picker'
import { createParts, instanceContext, usePart, useSelect } from './primitive'
import type { RootCapability } from './primitive'

/** The instance of the WeekPicker the parts are placed in. */
export const WeekPickerContext = createContext<AnyInstance | null>(null)

export function useWeekPickerInstance() {
  const instance = useContext(WeekPickerContext)
  if (!instance) {
    throw new Error(
      'Base UI: WeekPickerRootContext is missing. WeekPicker parts must be placed within <WeekPicker.Root>.',
    )
  }
  return instance
}

export const weekPickerApi = (instance: AnyInstance) => instance.api as unknown as WeekPickerApi

export const selectWeekPickerModel = (state: unknown, options: unknown) =>
  weekPickerModel(state, options)
const selectValue = (state: { value: unknown }) => state.value

/** The native input that carries the value and its validity: the Field validates it. */
function HiddenInput(props: { instance: AnyInstance; inputRef: unknown }) {
  const { validation } = useFieldContext()
  onCleanup(() => {
    validation.inputRef.current = null
  })
  return usePart(
    props.instance,
    'hiddenInput',
    {
      get ref() {
        return [validation.inputRef, props.inputRef] as never
      },
    },
    'input',
  )
}

/** The Root's Field side. */
const weekPickerCapability: RootCapability = (instance, options, props) => {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const value = useSelect(instance, selectValue)
  const link = new WeekPickerFieldLink(instance)
  const id = useBaseUiId(() => undefined)
  const input = {
    get id() {
      return id()
    },
    field,
    form,
    labelable,
    scope: undefined,
    legendId: undefined,
  } as unknown as GroupFieldInput
  const describedBy = () => labelable.getDescriptionProps({})['aria-describedby']
  const write = () => untrack(() => link.write(input))
  write()
  createRenderEffect(
    () => [fieldStateOf(field, input.id, undefined), labelable.labelId, describedBy()] as const,
    write,
    { defer: true },
  )
  createEffect(
    () =>
      [
        value(),
        input.id,
        options.name,
        options.disabled,
        field.name,
        field.disabled,
        labelable.labelId,
        describedBy(),
      ] as const,
    () => untrack(() => link.sync(input)),
  )
  const holder = props.instanceRef as { current: AnyInstance | null } | undefined
  if (holder) holder.current = instance
  return { props }
}

let root: ((props: Record<string, unknown>) => JSX.Element) | undefined

/** The WeekPicker's primitive around the Popover's root, which owns the open state. */
export function createWeekPickerRoot() {
  if (root) return root
  const { Root } = createParts(
    weekPickerPrimitive,
    {} as never,
    weekPickerCapability,
    popoverOptions,
  ) as unknown as { Root: (props: Record<string, unknown>) => JSX.Element }
  const Context = instanceContext(weekPickerPrimitive)

  function Provide(host: { inputRef: unknown; children?: JSX.Element }) {
    const instance = useContext(Context)
    return createComponent(WeekPickerContext, {
      value: instance,
      get children() {
        return [
          host.children,
          instance
            ? createComponent(HiddenInput, { instance, inputRef: host.inputRef })
            : undefined,
        ]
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
            get inputRef() {
              return rest.inputRef
            },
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
                  if (instance) weekPickerApi(instance).openChange(next, details, notify)
                  else notify?.(next, details)
                },
                get onOpenChangeComplete() {
                  return props.onOpenChangeComplete as ((open: boolean) => void) | undefined
                },
                get actionsRef() {
                  return props.actionsRef as never
                },
                get modal() {
                  return (props.modal ?? false) as boolean | 'trap-focus'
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
  return root
}
