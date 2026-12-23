'use client'
import * as React from 'react'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  getRollingNumberDisplay,
  getRollingNumberText,
  rollingNumberPrimitive,
  rollingNumberTags,
} from '@hamur/ui-dom/rolling-number'
import type {
  RollingNumberDirection,
  RollingNumberPlace,
  RollingNumberState as CoreRollingNumberState,
  RollingNumberTrend,
} from '@hamur/ui-core'
import { createParts, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import type { BaseUIComponentProps } from '../internals/types'

const rollingNumberRoot: RootCapability = (instance, _options, props) => ({
  props: { ...props, children: <Places instance={instance} /> },
})

const parts = createParts(rollingNumberPrimitive, rollingNumberTags, rollingNumberRoot)

function renderPlace(place: RollingNumberPlace) {
  if (place.kind === 'text') {
    return (
      <parts.Text key={place.key} place={place}>
        {place.text}
      </parts.Text>
    )
  }
  return (
    <parts.Digit key={place.key} place={place}>
      {place.glyphs.map((glyph) => (
        <parts.Glyph key={glyph.id} glyph={glyph}>
          {glyph.text}
        </parts.Glyph>
      ))}
    </parts.Digit>
  )
}

function Places({ instance }: { instance: AnyInstance }) {
  const text = useSelect(instance, getRollingNumberText)
  const display = useSelect(instance, getRollingNumberDisplay)
  return (
    <React.Fragment>
      <parts.Value>{text}</parts.Value>
      <parts.Display>
        {display.before.map(renderPlace)}
        <parts.Number>{display.number.map(renderPlace)}</parts.Number>
        {display.after.map(renderPlace)}
      </parts.Display>
      <parts.Status />
    </React.Fragment>
  )
}

const Root = parts.Root as unknown as React.ForwardRefExoticComponent<
  Omit<RollingNumber.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

/**
 * A formatted number whose digits move when the value changes. Screen readers and copying get the
 * newest value as text.
 * Renders a `<span>` element.
 */
export const RollingNumber = Root

export interface RollingNumberState extends CoreRollingNumberState {}

export type { RollingNumberDirection, RollingNumberTrend }

export interface RollingNumberProps extends Omit<
  BaseUIComponentProps<'span', RollingNumberState>,
  'children'
> {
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

export namespace RollingNumber {
  export type Props = RollingNumberProps
  export type State = RollingNumberState
  export type Trend = RollingNumberTrend
  export type Direction = RollingNumberDirection
}
