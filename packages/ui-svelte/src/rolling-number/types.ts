import type {
  RollingNumberDirection,
  RollingNumberState as CoreRollingNumberState,
  RollingNumberTrend,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export interface RollingNumberState extends CoreRollingNumberState {}

export type { RollingNumberDirection, RollingNumberTrend }

export interface RollingNumberProps extends Omit<
  PartProps<RollingNumberState>,
  'ref' | 'children'
> {
  ref?: HTMLSpanElement | null | undefined
  /** The number to show. */
  value: number
  /**
   * The locale used by `Intl.NumberFormat` when formatting the value.
   * Defaults to the user's runtime locale, and to `en-US` until the page has hydrated.
   */
  locale?: Intl.LocalesArgument | undefined
  /** Options to format the value: a currency, a unit, a percentage or the compact form. */
  format?: Intl.NumberFormatOptions | undefined
  /**
   * The direction the digits move in. `auto` is up when the value grows and down when it shrinks.
   * @default 'auto'
   */
  trend?: RollingNumberTrend | undefined
  /**
   * Whether the digits that change move. Set it to `false` while the value follows a drag or typing.
   * @default true
   */
  animated?: boolean | undefined
  /**
   * Whether screen readers announce a new value.
   * @default false
   */
  announce?: boolean | undefined
  /**
   * The milliseconds without another change before a new value is announced, so only the last of
   * several is.
   * @default 1000
   */
  announceDelay?: number | undefined
}

// The generated Root hands its `children` to the content, which draws the places instead.
export type RollingNumberRootProps = RollingNumberProps & { children?: undefined }
