import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'

export interface CarouselControlState {
  /**
   * Whether the control cannot be used: at the first or the last page without `loop`, with fewer
   * than two pages, or with `disabled`.
   */
  disabled: boolean
}

export interface CarouselControlProps
  extends NativeButtonProps, BaseUIComponentProps<'button', CarouselControlState> {
  /**
   * Whether the control should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}
