'use client'
import * as React from 'react'
import { angleSliderPrimitive, angleSliderTags } from '@hamur/ui-dom/angle-slider'
import type { AngleSliderApi } from '@hamur/ui-dom/angle-slider'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { AngleSliderRoot } from '../root/AngleSliderRoot'

type Handler = ((event: React.SyntheticEvent<HTMLInputElement>) => void) | undefined

// The blur and focus that restore `:focus-visible` are internal and skip the user's handlers.
const unlessRestoring = (instance: AnyInstance, handler: Handler) =>
  handler &&
  ((event: React.SyntheticEvent<HTMLInputElement>) => {
    if (!(instance.api as unknown as AngleSliderApi).isRestoringFocus()) handler(event)
  })

function renderInput(props: Record<string, unknown>) {
  const { defaultValue, ...rest } = props
  return <input {...rest} value={(rest.value ?? defaultValue) as string} suppressHydrationWarning />
}

function AngleSliderThumbInput(props: UsePartProps & { instance: AnyInstance }) {
  const { instance, inputRef, ...rest } = props
  return usePart(instance, 'input', { ...rest, ref: inputRef }, angleSliderTags.input)
}

/**
 * The thumb on the circle at the value. It holds the visually hidden `<input type="range">` that
 * takes focus and the keys.
 * Renders a `<div>` element and a nested `<input type="range">`.
 *
 * Documentation: [Base UI Angle Slider](https://base-ui.com/react/components/angle-slider)
 */
export const AngleSliderThumb = function AngleSliderThumb(componentProps: AngleSliderThumb.Props) {
  const {
    children,
    'aria-describedby': ariaDescribedBy,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    'aria-valuetext': ariaValueText,
    getAriaValueText,
    inputRef,
    onBlur,
    onFocus,
    onKeyDown,
    tabIndex,
    ...thumbProps
  } = componentProps
  const instance = useRootInstance(instanceContext(angleSliderPrimitive), 'AngleSlider')
  const input = (
    <AngleSliderThumbInput
      instance={instance}
      aria-describedby={ariaDescribedBy}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-valuetext={ariaValueText}
      getAriaValueText={getAriaValueText}
      onBlur={unlessRestoring(instance, onBlur as Handler)}
      onFocus={unlessRestoring(instance, onFocus as Handler)}
      onKeyDown={onKeyDown}
      tabIndex={tabIndex}
      inputRef={inputRef}
      render={renderInput}
    />
  )
  const props = {
    ...thumbProps,
    children: (
      <React.Fragment>
        {children}
        {input}
      </React.Fragment>
    ),
  }
  return usePart(instance, 'thumb', props as unknown as UsePartProps, angleSliderTags.thumb)
} as unknown as React.ForwardRefExoticComponent<
  Omit<AngleSliderThumb.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export type AngleSliderThumbState = AngleSliderRoot.State

export interface AngleSliderThumbProps extends Omit<
  BaseUIComponentProps<'div', AngleSliderThumb.State>,
  'onBlur' | 'onFocus' | 'onKeyDown'
> {
  /**
   * A string value forwarded to the [`aria-valuetext`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-valuetext) attribute of the `input`.
   * Ignored when `getAriaValueText` is provided.
   */
  'aria-valuetext'?: React.AriaAttributes['aria-valuetext'] | undefined
  /**
   * A function which returns a string value for the [`aria-valuetext`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-valuetext) attribute of the `input`.
   * Receives the visible text ("90°") and the value. By default the value is spelled with the long unit ("90 degrees").
   */
  getAriaValueText?: ((formattedValue: string, value: number) => string) | null | undefined
  /**
   * A ref to access the nested input element.
   */
  inputRef?: React.Ref<HTMLInputElement> | undefined
  /**
   * A blur handler forwarded to the `input`.
   */
  onBlur?: React.FocusEventHandler<HTMLInputElement> | undefined
  /**
   * A focus handler forwarded to the `input`.
   */
  onFocus?: React.FocusEventHandler<HTMLInputElement> | undefined
  /**
   * A keydown handler forwarded to the `input`.
   */
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement> | undefined
  /**
   * Optional tab index attribute forwarded to the `input`.
   */
  tabIndex?: number | undefined
}

export namespace AngleSliderThumb {
  export type State = AngleSliderThumbState
  export type Props = AngleSliderThumbProps
}
