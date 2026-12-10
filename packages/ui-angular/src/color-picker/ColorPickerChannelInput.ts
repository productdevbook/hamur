import {
  Directive,
  ElementRef,
  HostAttributeToken,
  computed,
  forwardRef,
  inject,
  input,
  numberAttribute,
  signal,
  untracked,
} from '@angular/core'
import {
  REASONS,
  getColorChannelFormatOptions,
  getColorChannelState,
  setColorPickerChannel,
} from '@hamur/ui-core'
import type { ColorChannel, ColorPickerChangeReason } from '@hamur/ui-core'
import { slotMark } from '@hamur/ui-core/primitive/index'
import { createColorPickerPartDetails } from '@hamur/ui-dom'
import { numberFieldPrimitive } from '@hamur/ui-dom/number-field'
import { injectColorPickerRootContext } from '../internals/colorPickerContext'
import { providePrimitive } from '../internals/primitive'
import { provideMutedField } from '../date-picker/context'
import { NumberFieldInput, NumberFieldRoot } from '../number-field/parts'
import { wrap } from '../number-field/numberFieldParts'

const optionalNumber = (value: unknown) =>
  value == null || value === '' ? undefined : numberAttribute(value)

const CHANNEL_REASONS: Record<string, ColorPickerChangeReason> = {
  [REASONS.keyboard]: REASONS.keyboard,
  [REASONS.inputBlur]: REASONS.inputBlur,
  [REASONS.inputPaste]: REASONS.inputPaste,
}

/**
 * The NumberField root of a ChannelInput, on the same `input`: it reads its options from the
 * channel and changes the picker's color.
 */
@Directive({
  providers: [providePrimitive(numberFieldPrimitive)],
  host: { '[attr.data-slot]': 'slot' },
})
export class ColorPickerChannelField extends NumberFieldRoot {
  /** The element is the Control's, as the other renderers write it: the root has no element. */
  protected readonly slot =
    (inject(ElementRef).nativeElement as HTMLElement).getAttribute('data-slot') ??
    slotMark(numberFieldPrimitive, 'control')['data-slot']
  /** Set by the input, which is created after its host directives. */
  readonly input = signal<ColorPickerChannelInput | undefined>(undefined)

  constructor() {
    super()
    const root = injectColorPickerRootContext()
    const part = () => this.input()!
    const state = computed(() => {
      const options = part()
      return getColorChannelState(root.model(), options.channel(), {
        step: options.step(),
        largeStep: options.largeStep(),
      })
    })
    wrap(this, () =>
      !this.input()
        ? {}
        : {
            value: state().value,
            min: state().range.min,
            max: state().range.max,
            step: state().range.step,
            largeStep: state().range.largeStep,
            smallStep: part().smallStep() ?? state().range.step / 10,
            format: part().format() ?? getColorChannelFormatOptions(part().channel()),
            locale: root.model().locale,
            disabled: root.model().disabled,
            readOnly: root.model().readOnly,
          },
    )
    const channel = () => untracked(this.input()!.channel)
    this.valueChange.subscribe(({ value, details }) => {
      const reason = CHANNEL_REASONS[details.reason]
      // Typed text and a cleared input wait for the commit (blur), as Input's text does.
      if (value == null || reason === undefined) {
        return
      }
      const color = setColorPickerChannel(untracked(root.model), channel(), value)
      if (
        !root.actions.setColor(
          color,
          createColorPickerPartDetails(reason, color, details.event, channel()),
        )
      ) {
        details.cancel()
      }
    })
    this.valueCommitted.subscribe(({ value, details }) => {
      if (value != null) {
        root.actions.commit(CHANNEL_REASONS[details.reason] ?? REASONS.none, details.event)
      }
    })
  }
}

/**
 * A number input for one channel, with NumberField's keys and parsing, clamped to the channel's
 * range when it is committed. It submits nothing of its own, and takes no part in a Field.
 * Apply it to an `input`.
 */
@Directive({
  selector: '[hamurColorPickerChannelInput]',
  exportAs: 'hamurColorPickerChannelInput',
  hostDirectives: [ColorPickerChannelField],
  host: { '[attr.aria-label]': 'label()' },
  providers: [
    { provide: NumberFieldRoot, useExisting: forwardRef(() => ColorPickerChannelField) },
    ...provideMutedField(false),
  ],
})
export class ColorPickerChannelInput extends NumberFieldInput {
  /** The channel the input shows and changes. */
  readonly channel = input.required<ColorChannel>()
  /** The step of the arrow keys. The channel's own by default. */
  readonly step = input<number | undefined, unknown>(undefined, { transform: optionalNumber })
  /** The step with Shift and Page Up or Page Down. The channel's own by default. */
  readonly largeStep = input<number | undefined, unknown>(undefined, { transform: optionalNumber })
  /** The step with Alt (or Meta). A tenth of the step by default. */
  readonly smallStep = input<number | undefined, unknown>(undefined, { transform: optionalNumber })
  /**
   * The `Intl.NumberFormatOptions` of the number. Degrees for hue, percent for saturation,
   * brightness, lightness and alpha by default.
   */
  readonly format = input<Intl.NumberFormatOptions | undefined>(undefined)

  private readonly picker = injectColorPickerRootContext()
  private readonly named =
    inject(new HostAttributeToken('aria-label'), { optional: true }) ??
    inject(new HostAttributeToken('aria-labelledby'), { optional: true })

  /** The channel's own name, unless the template names the input. */
  protected readonly label = computed(() =>
    this.named == null ? this.picker.model().labels[this.channel()] : null,
  )

  constructor() {
    super()
    inject(ColorPickerChannelField).input.set(this)
  }
}
