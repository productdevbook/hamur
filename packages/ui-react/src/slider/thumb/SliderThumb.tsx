'use client'
import * as React from 'react'
import {
  getSliderThumbIndex,
  getSliderViewValues,
  sliderPrimitive,
  sliderTags,
} from '@hamur/ui-dom/slider'
import type { SliderApi, SliderOptions, SliderView } from '@hamur/ui-dom/slider'
import { sliderThumbPrehydrationScript as prehydrationScript } from '@hamur/ui-dom'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { PrehydrationScript } from '../../internals/PrehydrationScript'
import type { SliderRootState } from '../root/SliderRoot'

type Handler = ((event: React.SyntheticEvent<HTMLInputElement>) => void) | undefined

// The blur and focus that restore `:focus-visible` are internal and skip the user's handlers.
const unlessRestoring = (instance: AnyInstance, key: unknown, handler: Handler) =>
  handler &&
  ((event: React.SyntheticEvent<HTMLInputElement>) => {
    if (!(instance.api as unknown as SliderApi).isRestoringFocus(key)) handler(event)
  })

function renderInput(props: Record<string, unknown>) {
  const { defaultValue, ...rest } = props
  return <input {...rest} value={(rest.value ?? defaultValue) as string} suppressHydrationWarning />
}

function SliderThumbInput(props: UsePartProps & { instance: AnyInstance }) {
  const { instance, inputRef, ...rest } = props
  return usePart(instance, 'input', { ...rest, ref: inputRef }, sliderTags.input)
}

/**
 * The draggable part of the slider at the tip of the indicator.
 * Renders a `<div>` element and a nested `<input type="range">`.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
export function SliderThumb(componentProps: SliderThumb.Props) {
  const {
    children,
    'aria-describedby': ariaDescribedBy,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    'aria-valuetext': ariaValueText,
    getAriaLabel,
    getAriaValueText,
    inputRef,
    onBlur,
    onFocus,
    onKeyDown,
    tabIndex,
    ...thumbProps
  } = componentProps
  const instance = useRootInstance(instanceContext(sliderPrimitive), 'Slider')
  const generatedKey = React.useId()
  const key = componentProps.index ?? generatedKey
  const options = instance.options as SliderOptions
  const state = instance.state as SliderView
  const shared = { partKey: key, index: componentProps.index, disabled: componentProps.disabled }
  const edge = options.thumbAlignment === 'edge'
  const last =
    getSliderThumbIndex(state, options, { key, index: componentProps.index }) ===
    getSliderViewValues(state, options).values.length - 1
  const input = (
    <SliderThumbInput
      {...shared}
      instance={instance}
      aria-describedby={ariaDescribedBy}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-valuetext={ariaValueText}
      getAriaLabel={getAriaLabel}
      getAriaValueText={getAriaValueText}
      onBlur={unlessRestoring(instance, key, onBlur as Handler)}
      onFocus={unlessRestoring(instance, key, onFocus as Handler)}
      onKeyDown={onKeyDown}
      tabIndex={tabIndex}
      inputRef={inputRef}
      render={renderInput}
    />
  )
  const props = {
    suppressHydrationWarning: edge || undefined,
    ...thumbProps,
    ...shared,
    children: (
      <React.Fragment>
        {children}
        {input}
        {/* Rendered with the last thumb to ensure all preceding thumbs are already in the DOM. */}
        {last && edge && <PrehydrationScript script={prehydrationScript} />}
      </React.Fragment>
    ),
  }
  return usePart(instance, 'thumb', props as UsePartProps, sliderTags.thumb)
}

export interface ThumbMetadata {
  inputId: string | undefined
}

export interface SliderThumbState extends SliderRootState {}

export interface SliderThumbProps extends Omit<
  BaseUIComponentProps<'div', SliderThumbState>,
  'onBlur' | 'onFocus' | 'onKeyDown'
> {
  /**
   * Whether the thumb should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * A string value forwarded to the [`aria-valuetext`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-valuetext) attribute of the `input`.
   * Ignored when `getAriaValueText` is provided.
   */
  'aria-valuetext'?: React.AriaAttributes['aria-valuetext'] | undefined
  /**
   * A function which returns a string value for the [`aria-label`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-label) attribute of the `input`.
   */
  getAriaLabel?: ((index: number) => string) | null | undefined
  /**
   * A function which returns a string value for the [`aria-valuetext`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-valuetext) attribute of the `input`.
   * This is important for screen reader users.
   */
  getAriaValueText?:
    | ((formattedValue: string, value: number, index: number) => string)
    | null
    | undefined
  /**
   * The index of the thumb which corresponds to the index of its value in the
   * `value` or `defaultValue` array.
   * This prop is required to support server-side rendering for range sliders
   * with multiple thumbs.
   * @example
   * ```tsx
   * <Slider.Root value={[10, 20]}>
   *   <Slider.Thumb index={0} />
   *   <Slider.Thumb index={1} />
   * </Slider.Root>
   * ```
   */
  index?: number | undefined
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

export namespace SliderThumb {
  export type State = SliderThumbState
  export type Props = SliderThumbProps
}
