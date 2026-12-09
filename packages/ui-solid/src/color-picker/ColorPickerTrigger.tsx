import { createEffect, createMemo, createSignal, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getColorPickerLabelledBy, getColorPickerTriggerProps } from '@hamur/ui-dom/color-picker'
import type { ColorPickerApi } from '@hamur/ui-dom/color-picker'
import { isColorPickerPartNamed } from '@hamur/ui-dom'
import { useBaseUiId } from '../internals/ids'
import { useSelect } from '../internals/primitive'
import { PopoverTrigger } from '../popover/PopoverTrigger'
import type { PopoverTriggerProps, PopoverTriggerState } from '../popover/PopoverTrigger'
import { usePickerInstance, usePickerModel } from './context'

/**
 * A button that opens the popup. It is named "Choose color" with the color's name ("Choose color,
 * dark blue") unless it has text or `aria-label`; a `ColorPicker.Swatch` inside shows the color.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */
export function ColorPickerTrigger(props: ColorPickerTriggerProps): JSX.Element {
  const instance = usePickerInstance()
  const model = usePickerModel(instance)
  const labelledBy = useSelect(instance, getColorPickerLabelledBy as never)
  const id = useBaseUiId(() => props.id)
  let element: HTMLElement | null = null
  const children = createMemo(() => props.children)

  // The server render reads the text the children carry; once mounted, the rendered text counts.
  const [renderedText, setRenderedText] = createSignal<string | null>(null)
  createEffect(children, () => {
    setRenderedText(element?.textContent ?? '')
  })
  const named = () => {
    const child = children()
    return isColorPickerPartNamed({
      label: props['aria-label'],
      labelledBy: props['aria-labelledby'],
      text:
        renderedText() ??
        (typeof child === 'string' || typeof child === 'number' ? String(child) : ''),
    })
  }
  const picker = createMemo(() => {
    model()
    labelledBy()
    return getColorPickerTriggerProps(instance, {
      named: named(),
      id: id(),
      disabled: props.disabled,
    })
  })

  const part = merge(
    {
      get 'aria-label'() {
        return picker()['aria-label']
      },
      get 'aria-labelledby'() {
        return picker()['aria-labelledby']
      },
      get 'data-empty'() {
        return picker()['data-empty']
      },
    },
    omit(props, 'children', 'id', 'disabled', 'ref'),
    {
      get children() {
        return children()
      },
      get id() {
        return id()
      },
      get disabled() {
        return picker().disabled
      },
      get ref() {
        return [
          (target: HTMLElement | null) => {
            element = target
            ;(instance.api as unknown as ColorPickerApi).setElement('trigger', target)
          },
          props.ref,
        ]
      },
    },
  ) as PopoverTriggerProps

  return <PopoverTrigger {...part} />
}

export interface ColorPickerTriggerState extends PopoverTriggerState {}

export interface ColorPickerTriggerProps extends Omit<
  PopoverTriggerProps,
  'handle' | 'payload' | 'openOnHover' | 'delay' | 'closeDelay'
> {}

export namespace ColorPickerTrigger {
  export type State = ColorPickerTriggerState
  export type Props = ColorPickerTriggerProps
}
