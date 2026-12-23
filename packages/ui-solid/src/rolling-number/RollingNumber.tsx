import { createComponent, untrack, For } from 'solid-js'
import type { Accessor } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  RollingNumberDigit,
  RollingNumberDirection,
  RollingNumberGlyph,
  RollingNumberPlace,
  RollingNumberState as CoreRollingNumberState,
  RollingNumberText,
  RollingNumberTrend,
} from '@hamur/ui-core'
import {
  getRollingNumberDisplay,
  getRollingNumberText,
  rollingNumberPrimitive,
  rollingNumberTags,
} from '@hamur/ui-dom/rolling-number'
import type { PartProps } from '../internals/Element'
import { createParts, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { withProps } from '../internals/withProps'

const rollingNumberRoot: RootCapability = (instance, _options, props) => ({
  props: withProps(props, {
    children: { get: () => <Places instance={instance} />, enumerable: true },
  }),
})

const parts = createParts(rollingNumberPrimitive, rollingNumberTags, rollingNumberRoot)

function Places(props: { instance: Parameters<RootCapability>[0] }) {
  const instance = untrack(() => props.instance)
  const text = useSelect(instance, getRollingNumberText)
  const display = useSelect(instance, getRollingNumberDisplay)
  return (
    <>
      <parts.Value>{text()}</parts.Value>
      <parts.Display>
        <PlaceList places={display().before} />
        <parts.Number>
          <PlaceList places={display().number} />
        </parts.Number>
        <PlaceList places={display().after} />
      </parts.Display>
      <parts.Status />
    </>
  )
}

function PlaceList(props: { places: readonly RollingNumberPlace[] }) {
  return (
    <For each={props.places} keyed={(place: RollingNumberPlace) => place.key}>
      {(place: Accessor<RollingNumberPlace>) =>
        untrack(() => place().kind) === 'text' ? (
          <parts.Text place={place() as RollingNumberText}>
            {(place() as RollingNumberText).text}
          </parts.Text>
        ) : (
          <parts.Digit place={place() as RollingNumberDigit}>
            <For
              each={(place() as RollingNumberDigit).glyphs}
              keyed={(glyph: RollingNumberGlyph) => glyph.id}
            >
              {(glyph: Accessor<RollingNumberGlyph>) => (
                <parts.Glyph glyph={glyph()}>{glyph().text}</parts.Glyph>
              )}
            </For>
          </parts.Digit>
        )
      }
    </For>
  )
}

/**
 * A formatted number whose digits move when the value changes. Screen readers and copying get the
 * newest value as text.
 * Renders a `<span>` element.
 */
export function RollingNumber(props: RollingNumberProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface RollingNumberState extends CoreRollingNumberState {}

export type { RollingNumberDirection, RollingNumberTrend }

export interface RollingNumberProps
  extends
    PartProps<RollingNumberState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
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
