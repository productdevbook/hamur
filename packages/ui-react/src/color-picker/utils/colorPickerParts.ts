'use client'
import * as React from 'react'
import type { ColorPickerModel } from '@hamur/ui-core'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import { colorPickerPrimitive, getColorPickerModelOf } from '@hamur/ui-dom/color-picker'
import type { ColorPickerApi } from '@hamur/ui-dom/color-picker'
import type { ColorPickerActions } from '@hamur/ui-dom'
import { instanceContext, memo, useRootInstance, useSelect } from '../../internals/primitive'

const RootContext = instanceContext(colorPickerPrimitive)
const noModel = () => undefined

/** The instance of the `ColorPicker.Root` the part is placed within. */
export const usePickerInstance = () => useRootInstance(RootContext, 'ColorPicker')

/** The picker's model, read again when it changes. */
export const usePickerModel = (instance: AnyInstance) =>
  useSelect(instance, getColorPickerModelOf as never) as ColorPickerModel

/** The instance of the enclosing part with a scope of its own (the Area, a ChannelSlider, ...). */
export function useScopeInstance(primitive: Primitive, context: string, part: string) {
  const instance = React.useContext(instanceContext(primitive))
  if (!instance) {
    throw new Error(
      `Base UI: ${context}Context is missing. ColorPicker.${part} must be placed within <ColorPicker.${context.slice('ColorPicker'.length)}>.`,
    )
  }
  return instance
}

const actionsOf = memo((instance: AnyInstance): ColorPickerActions => ({
  setColor: (color, details) =>
    (instance.api as unknown as ColorPickerApi).actions.setColor(color, details),
  commit: (reason, event) =>
    (instance.api as unknown as ColorPickerApi).actions.commit(reason, event),
}))

/** Inside a `ColorPicker.Root`, its model and actions (a swatch's picker); else `undefined`. */
export function useColorPickerBinding() {
  const instance = React.useContext(RootContext)
  const model = useSelect(
    instance ?? EMPTY,
    (instance ? getColorPickerModelOf : noModel) as never,
  ) as ColorPickerModel | undefined
  return instance ? { model: model!, actions: actionsOf(instance) } : undefined
}

const EMPTY = { watch: () => () => {}, state: {}, options: {} } as unknown as AnyInstance
