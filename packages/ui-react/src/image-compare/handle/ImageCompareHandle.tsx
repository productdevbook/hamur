'use client'
import * as React from 'react'
import { imageComparePrimitive, imageCompareTags } from '@hamur/ui-dom/image-compare'
import type { ImageCompareApi } from '@hamur/ui-dom/image-compare'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { ImageCompareRoot } from '../root/ImageCompareRoot'

type Handler = ((event: React.SyntheticEvent<HTMLInputElement>) => void) | undefined

// The blur and focus that restore `:focus-visible` are internal and skip the user's handlers.
const unlessRestoring = (instance: AnyInstance, handler: Handler) =>
  handler &&
  ((event: React.SyntheticEvent<HTMLInputElement>) => {
    if (!(instance.api as unknown as ImageCompareApi).isRestoringFocus()) handler(event)
  })

function renderInput(props: Record<string, unknown>) {
  const { defaultValue, ...rest } = props
  return <input {...rest} value={(rest.value ?? defaultValue) as string} suppressHydrationWarning />
}

function ImageCompareHandleInput(props: UsePartProps & { instance: AnyInstance }) {
  const { instance, inputRef, ...rest } = props
  return usePart(instance, 'input', { ...rest, ref: inputRef }, imageCompareTags.input)
}

/**
 * The grip at the position. It holds the visually hidden `<input type="range">` that takes
 * focus and the keys.
 * Renders a `<div>` element and a nested `<input type="range">`.
 */
export const ImageCompareHandle = function ImageCompareHandle(
  componentProps: ImageCompareHandle.Props,
) {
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
    ...handleProps
  } = componentProps
  const instance = useRootInstance(instanceContext(imageComparePrimitive), 'ImageCompare')
  const input = (
    <ImageCompareHandleInput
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
    ...handleProps,
    children: (
      <React.Fragment>
        {children}
        {input}
      </React.Fragment>
    ),
  }
  return usePart(instance, 'handle', props as unknown as UsePartProps, imageCompareTags.handle)
} as unknown as React.ForwardRefExoticComponent<
  Omit<ImageCompareHandle.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export type ImageCompareHandleState = ImageCompareRoot.State

export interface ImageCompareHandleProps extends Omit<
  BaseUIComponentProps<'div', ImageCompareHandle.State>,
  'onBlur' | 'onFocus' | 'onKeyDown'
> {
  /**
   * A string value forwarded to the [`aria-valuetext`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-valuetext) attribute of the `input`.
   * Ignored when `getAriaValueText` is provided.
   */
  'aria-valuetext'?: React.AriaAttributes['aria-valuetext'] | undefined
  /**
   * A function which returns a string value for the [`aria-valuetext`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-valuetext) attribute of the `input`.
   * Receives the formatted value ("50%") and the value. By default the value is spelled with the long unit ("50 percent").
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

export namespace ImageCompareHandle {
  export type State = ImageCompareHandleState
  export type Props = ImageCompareHandleProps
}
