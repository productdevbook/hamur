import {
  ApplicationRef,
  Component,
  afterRenderEffect,
  booleanAttribute,
  computed,
  inject,
  input,
  numberAttribute,
  untracked,
} from '@angular/core'
import type {
  RollingNumberDirection,
  RollingNumberState as CoreRollingNumberState,
  RollingNumberTrend,
} from '@hamur/ui-core'
import {
  getRollingNumberDisplay,
  getRollingNumberText,
  rollingNumberPrimitive as PRIMITIVE,
} from '@hamur/ui-dom/rolling-number'
import type { ClassNameInput, StyleInput } from '../internals/hostProps'
import {
  derived,
  injectPart,
  injectRoot,
  instanceOf,
  providePrimitive,
  renderNow,
} from '../internals/primitive'
import {
  RollingNumberDigitRun,
  RollingNumberDigitSlot,
  RollingNumberDisplay,
  RollingNumberGlyphSlot,
  RollingNumberStatus,
  RollingNumberTextSlot,
  RollingNumberValue,
} from './slots'

// `before` and `after` hold texts only, and the template type check knows it.
const TEXT = `<span hamurRollingNumberText [place]="place">{{ place.text }}</span>`

const PLACE = `@if (place.kind === 'text') {<span hamurRollingNumberText [place]="place">{{
    place.text
  }}</span>} @else {<span hamurRollingNumberDigit [place]="place"
    >@for (glyph of place.glyphs; track glyph.id) {<span hamurRollingNumberGlyph [glyph]="glyph">{{
        glyph.text
      }}</span>}</span
  >}`

export interface RollingNumberState extends CoreRollingNumberState {}

export type { RollingNumberDirection, RollingNumberTrend }

/**
 * A formatted number whose digits move when the value changes. Screen readers and copying get the
 * newest value as text.
 */
@Component({
  selector: '[hamurRollingNumber]',
  exportAs: 'hamurRollingNumber',
  imports: [
    RollingNumberDigitRun,
    RollingNumberDigitSlot,
    RollingNumberDisplay,
    RollingNumberGlyphSlot,
    RollingNumberStatus,
    RollingNumberTextSlot,
    RollingNumberValue,
  ],
  providers: [providePrimitive(PRIMITIVE)],
  host: {
    '[attr.data-slot]': "part.attr('data-slot')",
    '[attr.data-changing]': "part.attr('data-changing')",
    '[attr.data-direction]': "part.attr('data-direction')",
  },
  template: `<span hamurRollingNumberValue>{{ text() }}</span
    ><span hamurRollingNumberDisplay>
      @for (place of display().before; track place.key) {
        ${TEXT}
      }
      @if (display().number.length) {
        <bdi hamurRollingNumberDigitRun>
          @for (place of display().number; track place.key) {
            ${PLACE}
          }
        </bdi>
      }
      @for (place of display().after; track place.key) {
        ${TEXT}
      }
    </span>
    @if (announce()) {
      <span hamurRollingNumberStatus></span>
    }`,
})
export class RollingNumber {
  /** The number to show. */
  readonly value = input.required<number, unknown>({ transform: numberAttribute })
  /** The locale used by `Intl.NumberFormat` when formatting the value. Defaults to the user's
runtime locale, and to `en-US` until the page has hydrated. */
  readonly locale = input<Intl.LocalesArgument | undefined>(undefined)
  /** Options to format the value: a currency, a unit, a percentage or the compact form. */
  readonly format = input<Intl.NumberFormatOptions | undefined>(undefined)
  /** The direction the digits move in. `auto` is up when the value grows and down when it
shrinks. */
  readonly trend = input<RollingNumberTrend>('auto')
  /** Whether the digits that change move. Set it to `false` while the value follows a drag or
typing. */
  readonly animated = input<boolean, unknown>(true, { transform: booleanAttribute })
  /** Whether screen readers announce a new value. */
  readonly announce = input<boolean, unknown>(false, { transform: booleanAttribute })
  /** The milliseconds without another change before a new value is announced, so only the last of
several is. */
  readonly announceDelay = input<number, unknown>(1000, { transform: numberAttribute })
  readonly className = input<ClassNameInput<RollingNumberState>>(undefined)
  readonly styleFn = input<StyleInput<RollingNumberState>>(undefined)
  protected readonly part = injectPart(PRIMITIVE, 'root', this)
  readonly state = this.part.state
  private readonly root = injectRoot(PRIMITIVE)
  private readonly textOf = derived(this.root, (instance, tracker) => {
    const view = instance.view(tracker)
    return getRollingNumberText(view.state as never, view.options as never)
  })
  private readonly displayOf = derived(this.root, (instance, tracker) => {
    const view = instance.view(tracker)
    return getRollingNumberDisplay(view.state as never, view.options as never)
  })
  protected readonly text = computed(() => this.textOf().value)
  protected readonly display = computed(() => this.displayOf().value)

  constructor() {
    const render = renderNow(inject(ApplicationRef))
    // Angular's own render of what is drawn may come after the frame that starts the digits.
    afterRenderEffect((onCleanup) => {
      const { value } = this.displayOf()
      const instance = instanceOf(this.root)
      const stop = untracked(() =>
        instance.watch((tracker) => {
          const { state, options } = instance.view(tracker)
          if (getRollingNumberDisplay(state as never, options as never) !== value)
            queueMicrotask(render)
        }),
      )
      onCleanup(stop)
    })
  }
}
