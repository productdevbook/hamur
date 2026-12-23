import { h } from 'vue'
import type {
  RollingNumberDirection,
  RollingNumberPlace,
  RollingNumberState as CoreRollingNumberState,
  RollingNumberTrend,
} from '@hamur/ui-core'
import {
  getRollingNumberDisplay,
  getRollingNumberText,
  rollingNumberPrimitive,
  rollingNumberTags,
} from '@hamur/ui-dom/rolling-number'
import { createBareParts, useOption } from '../primitive'
import type { PartLife, Parts, RootCapability } from '../primitive'

export interface RollingNumberState extends CoreRollingNumberState {}
export type { RollingNumberDirection, RollingNumberTrend }

export const RollingNumberDataAttributes = {
  /** Present while digits are moving. Each digit that moves has it too. */
  changing: 'data-changing',
  /** Where the number goes while digits are moving: `up` or `down`. */
  direction: 'data-direction',
} as const
export const RollingNumberCssVars = {
  /** Set on each digit: its place from the right, `0` for the rightmost. */
  position: '--rolling-number-position',
} as const

const rollingNumberRoot: RootCapability = {
  props: {},
  setup(instance) {
    const text = useOption(instance, getRollingNumberText)
    const display = useOption(instance, getRollingNumberDisplay)
    const render = (place: RollingNumberPlace) =>
      place.kind === 'text'
        ? h(parts.Text, { key: place.key, place }, () => place.text)
        : h(parts.Digit, { key: place.key, place }, () =>
            place.glyphs.map((glyph) => h(parts.Glyph, { key: glyph.id, glyph }, () => glyph.text)),
          )
    return {
      attrs: (rest) => rest,
      after: () => [],
      end: () => [
        h(parts.Value, null, () => text.value),
        h(parts.Display, null, () => [
          ...display.value.before.map(render),
          h(parts.Number, null, () => display.value.number.map(render)),
          ...display.value.after.map(render),
        ]),
        h(parts.Status),
      ],
    }
  },
}

// Vue declares no prop for an internal option, so the parts the Root renders declare theirs here.
const takes = (name: string): PartLife =>
  Object.assign(() => undefined, { props: { [name]: { type: Object, default: undefined } } })

const parts: Parts<typeof rollingNumberPrimitive, typeof rollingNumberTags> =
  /* @__PURE__ */ createBareParts(rollingNumberPrimitive, rollingNumberTags, rollingNumberRoot, {
    text: /* @__PURE__ */ takes('place'),
    digit: /* @__PURE__ */ takes('place'),
    glyph: /* @__PURE__ */ takes('glyph'),
  })

/**
 * A formatted number whose digits move when the value changes. Screen readers and copying get the
 * newest value as text.
 * Renders a `<span>` element.
 */
export const RollingNumber = parts.Root
