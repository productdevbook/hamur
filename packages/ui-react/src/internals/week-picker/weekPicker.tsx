'use client'
import * as React from 'react'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  WeekPickerFieldLink,
  weekPickerModel,
  weekPickerPrimitive,
} from '@hamur/ui-dom/week-picker'
import type { WeekPickerApi } from '@hamur/ui-dom/week-picker'
import { pickerPopoverOf } from '@hamur/ui-dom/picker-primitive'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { useStableCallback } from '@hamur/ui-utils/useStableCallback'
import {
  createParts,
  holdWrites,
  instanceContext,
  memo,
  rootId,
  usePart,
  useSelect,
} from '../primitive'
import type { RootCapability } from '../primitive'
import { useFieldRootContext } from '../field-root-context/FieldRootContext'
import { useFormContext } from '../form-context/FormContext'
import { useLabelableContext } from '../labelable-provider/LabelableContext'
import { NOOP } from '../noop'
import { PopoverRoot } from '../../popover/root/PopoverRoot'
import { usePopoverRootContext } from '../../popover/root/PopoverRootContext'

/** The instance of the WeekPicker the parts are placed in. */
export const WeekPickerContext = React.createContext<AnyInstance | null>(null)

export function useWeekPickerInstance() {
  const instance = React.useContext(WeekPickerContext)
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

/** A ref callback that hands the Trigger's element to the picker. */
export const triggerRefOf = memo(
  (instance: AnyInstance) => (element: HTMLElement | null) =>
    weekPickerApi(instance).setTrigger(element),
)

const linkOf = memo((instance: AnyInstance) => new WeekPickerFieldLink(instance))

/** The native input that carries the value and its validity: the Field validates it. */
function HiddenInput(props: {
  instance: AnyInstance
  inputRef: React.Ref<HTMLInputElement> | undefined
}) {
  const { validation } = useFieldRootContext()
  const ref = useMergedRefs(props.inputRef, validation.inputRef)
  // The input only mirrors the value; React wants a handler beside the controlled `value`.
  return usePart(
    props.instance,
    'hiddenInput',
    { ref, onChange: NOOP, suppressHydrationWarning: true },
    'input',
  )
}

/** The Root's Field side and the hidden input after its children. */
const weekPickerCapability: RootCapability = (instance, _options, props) => {
  const { inputRef } = props
  const field = useFieldRootContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const value = useSelect(instance, selectValue)
  const link = linkOf(instance)
  const input = {
    id: `base-ui-${rootId(instance)}`,
    field,
    form,
    labelable,
    scope: undefined,
    legendId: undefined,
  } as unknown as GroupFieldInput
  holdWrites(instance, () => link.write(input))
  return {
    props,
    after: (
      <HiddenInput
        key="hidden-input"
        instance={instance}
        inputRef={inputRef as React.Ref<HTMLInputElement> | undefined}
      />
    ),
    commit: () => link.sync(input),
    deps: [value, field, form, labelable],
  }
}

const { Root } = createParts(weekPickerPrimitive, {} as never, weekPickerCapability) as unknown as {
  Root: React.FC<Record<string, unknown>>
}
const Context = instanceContext(weekPickerPrimitive)

function Provide(props: {
  instanceRef: React.MutableRefObject<AnyInstance | null>
  children?: React.ReactNode
}) {
  const instance = React.useContext(Context)
  props.instanceRef.current = instance
  return <WeekPickerContext.Provider value={instance}>{props.children}</WeekPickerContext.Provider>
}

function Inner(
  props: Record<string, unknown> & {
    instanceRef: React.MutableRefObject<AnyInstance | null>
    children?: React.ReactNode
  },
) {
  const { instanceRef, children, ...rest } = props
  const store = usePopoverRootContext()
  const open = store.useState('open')
  return (
    <Root {...rest} open={open} popover={pickerPopoverOf(store)}>
      <Provide instanceRef={instanceRef}>{children}</Provide>
    </Root>
  )
}

/** The WeekPicker's primitive inside the Popover's root, which owns the open state. */
export function WeekPickerRootPart(props: Record<string, unknown>) {
  const {
    open,
    defaultOpen,
    onOpenChange,
    onOpenChangeComplete,
    actionsRef,
    modal = false,
    ...rest
  } = props as Record<string, any>
  const instanceRef = React.useRef<AnyInstance | null>(null)
  const handleOpenChange = useStableCallback((next: boolean, details: any) => {
    const instance = instanceRef.current
    if (instance) weekPickerApi(instance).openChange(next, details, onOpenChange)
    else onOpenChange?.(next, details)
  })
  return (
    <PopoverRoot
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={handleOpenChange}
      onOpenChangeComplete={onOpenChangeComplete}
      actionsRef={actionsRef}
      modal={modal}
    >
      <Inner {...rest} instanceRef={instanceRef} />
    </PopoverRoot>
  )
}
