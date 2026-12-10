'use client'
import * as React from 'react'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import { PickerFieldLink, pickerModel, pickerPopoverOf } from '@hamur/ui-dom/picker-primitive'
import type { PickerApi } from '@hamur/ui-dom/picker-primitive'
import { useStableCallback } from '@hamur/ui-utils/useStableCallback'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import { createParts, holdWrites, instanceContext, memo, rootId, useSelect } from '../primitive'
import type { RootCapability } from '../primitive'
import { useFieldRootContext } from '../field-root-context/FieldRootContext'
import { useFormContext } from '../form-context/FormContext'
import { useLabelableContext } from '../labelable-provider/LabelableContext'
import { useFieldsetRootContext } from '../../fieldset/root/FieldsetRootContext'
import { PopoverRoot } from '../../popover/root/PopoverRoot'
import { usePopoverRootContext } from '../../popover/root/PopoverRootContext'

/**
 * The instance of the picker the parts are placed in. The six pickers share their parts, so the
 * six Roots provide it.
 */
export const PickerContext = React.createContext<AnyInstance | null>(null)

export function usePickerInstance() {
  const instance = React.useContext(PickerContext)
  if (!instance) {
    throw new Error(
      'Base UI: DatePickerRootContext is missing. DatePicker parts must be placed within <DatePicker.Root> or <DateRangePicker.Root>.',
    )
  }
  return instance
}

export const pickerApi = (instance: AnyInstance) => instance.api as unknown as PickerApi

export const selectPickerModel = (state: unknown, options: unknown) => pickerModel(state, options)

/** A ref callback that hands an element to the picker (`setControl`, `setTrigger`). */
export const controlRefOf = memo(
  (instance: AnyInstance) => (element: HTMLElement | null) =>
    pickerApi(instance).setControl(element),
)
export const triggerRefOf = memo(
  (instance: AnyInstance) => (element: HTMLElement | null) =>
    pickerApi(instance).setTrigger(element),
)

const linkOf = memo((instance: AnyInstance) => new PickerFieldLink(instance))

/** The Root's Field side: the Field's state for every kind, a range's registration. */
const pickerCapability: RootCapability = (instance, _options, props) => {
  const field = useFieldRootContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetRootContext(true)
  const model = useSelect(instance, selectPickerModel)
  const link = linkOf(instance)
  const input = {
    id: `base-ui-${rootId(instance)}`,
    field,
    form,
    labelable,
    scope: undefined,
    legendId: fieldset?.legendId,
  } as unknown as GroupFieldInput
  holdWrites(instance, () => link.write(input))
  return {
    props,
    commit: () => link.sync(input),
    deps: [model, field, form, labelable, fieldset?.legendId],
  }
}

/** The Root of a picker's primitive inside the Popover's root, which owns the open state. */
export const createPickerRoot = memo(function createPickerRoot(primitive: Primitive) {
  const { Root } = createParts(primitive, {} as never, pickerCapability) as unknown as {
    Root: React.FC<Record<string, unknown>>
  }
  const Context = instanceContext(primitive)

  function Provide(props: {
    instanceRef: React.MutableRefObject<AnyInstance | null>
    children?: React.ReactNode
  }) {
    const instance = React.useContext(Context)
    props.instanceRef.current = instance
    return <PickerContext.Provider value={instance}>{props.children}</PickerContext.Provider>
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

  return function PickerRoot(props: Record<string, unknown>) {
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
      if (instance) pickerApi(instance).openChange(next, details, onOpenChange)
      else onOpenChange?.(next, details)
    })
    const handleOpenChangeComplete = useStableCallback((next: boolean) => {
      const instance = instanceRef.current
      if (instance) pickerApi(instance).openChangeComplete(next, onOpenChangeComplete)
      else onOpenChangeComplete?.(next)
    })
    return (
      <PopoverRoot
        open={open}
        defaultOpen={defaultOpen}
        onOpenChange={handleOpenChange}
        onOpenChangeComplete={handleOpenChangeComplete}
        actionsRef={actionsRef}
        modal={modal}
      >
        <Inner {...rest} instanceRef={instanceRef} />
      </PopoverRoot>
    )
  }
})
