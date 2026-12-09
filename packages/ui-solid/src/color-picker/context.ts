import { merge, useContext } from 'solid-js'
import type { ColorChannel, ColorPickerModel, WorkingColor } from '@hamur/ui-core'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import { colorPickerPrimitive, getColorPickerModelOf } from '@hamur/ui-dom/color-picker'
import type { ColorPickerApi } from '@hamur/ui-dom/color-picker'
import type { ColorPickerActions } from '@hamur/ui-dom'
import { useBaseUiId } from '../internals/ids'
import { instanceContext, useRootInstance, usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'

const RootContext = instanceContext(colorPickerPrimitive)

/** The instance of the `ColorPicker.Root` the part is placed within. */
export const usePickerInstance = () => useRootInstance(colorPickerPrimitive, 'ColorPicker')

/** The picker's model, an accessor that follows it. */
export const usePickerModel = (instance: AnyInstance) =>
  useSelect(instance, getColorPickerModelOf as never) as () => ColorPickerModel

/** The instance of the enclosing part with a scope of its own (the Area, a ChannelSlider, ...). */
export function useScopeInstance(primitive: Primitive, context: string, part: string) {
  const instance = useContext(instanceContext(primitive))
  if (!instance) {
    throw new Error(
      `Base UI: ${context}Context is missing. ColorPicker.${part} must be placed within <ColorPicker.${context.slice('ColorPicker'.length)}>.`,
    )
  }
  return instance
}

/** The option a part with a scope of its own takes: the picker's instance. */
export const scopeOf = () => {
  const root = usePickerInstance()
  return () => ({ root })
}

/** Inside a `ColorPicker.Root`, its model and actions (a swatch's picker); else `undefined`. */
export function useOptionalColorPickerRootContext():
  | { readonly model: ColorPickerModel; readonly actions: ColorPickerActions }
  | undefined {
  const instance = useContext(RootContext)
  if (!instance) return undefined
  const model = usePickerModel(instance)
  const api = () => instance.api as unknown as ColorPickerApi
  return {
    get model() {
      return model()
    },
    actions: {
      setColor: (color, details) => api().actions.setColor(color, details),
      commit: (reason, event) => api().actions.commit(reason, event),
    },
  }
}

/**
 * A thumb's range inputs show the picker's value, as controlled inputs do: a change the picker did
 * not keep (read only, canceled) is put back. The thumb hears the `change` after the input's own
 * handler ran, so it reads the value the input is rendered with once the picker took the change.
 */
export function rangeInputs(instance: AnyInstance) {
  const elements = new Map<string, HTMLInputElement | null>()
  return {
    ref: (slot: string) => (element: HTMLInputElement | null) => {
      elements.set(slot, element)
    },
    putBack(event: Event) {
      for (const [slot, element] of elements) {
        if (!element || element !== event.target) continue
        const handle = instance.part(slot as never)
        const expected = handle.evaluate(handle.props).attrs.value
        if (expected !== undefined && element.valueAsNumber !== Number(expected)) {
          element.value = expected
        }
      }
    },
  }
}

/** A thumb's visually hidden range input, nested in the thumb, labelled by the picker and itself. */
export function ScopeInput(props: {
  instance: AnyInstance
  slot: string
  ref?: (element: HTMLInputElement | null) => void
  getAriaValueText?: ((channel: ColorChannel, color: WorkingColor) => string) | undefined
}) {
  const id = useBaseUiId()
  const part = merge(
    {
      get id() {
        return id()
      },
      get inputId() {
        return id()
      },
      get ref() {
        return props.ref
      },
    },
    'getAriaValueText' in props
      ? {
          get getAriaValueText() {
            return props.getAriaValueText
          },
        }
      : {},
  )
  return usePart(props.instance, props.slot, part as UsePartProps, 'input')
}
