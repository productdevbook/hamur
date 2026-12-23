import { Directive, HostAttributeToken, inject, input, output } from '@angular/core'
import type { Signal } from '@angular/core'
import type {
  DateFieldAutoComplete,
  DateFieldKind,
  DateFieldLabels,
  DateFieldSegmentRole,
  DateString,
  TimeGranularity,
} from '@hamur/ui-core'
import type { DateFieldController } from '@hamur/ui-dom'
import type { SegmentFieldApi } from '@hamur/ui-dom/segment-field'
import type { ClassNameInput, StyleInput } from '../internals/hostProps'
import { createRoot, injectPart, instanceOf } from '../internals/primitive'
import type { RefInput } from '../internals/refs'
import { SegmentFieldRootBase } from './parts'
import type { DateFieldRootState } from './parts'
import { PRIMITIVES, injectSegmentFieldRoot } from './segmentFieldParts'
import type {
  DateFieldParts,
  DateFieldRootChangeEventDetails,
  DateFieldValueChangeEvent,
} from './types'

export type { DateFieldRootState }

/** The inputs only some of the fields have; each Root reads its own. */
export interface DateFieldKindInputs {
  min: string | undefined
  max: string | undefined
  step: number | undefined
  hourCycle: 12 | 24 | undefined
  granularity: TimeGranularity | undefined
  isDateUnavailable: ((date: DateString) => boolean) | undefined
  autoComplete: DateFieldAutoComplete | undefined
}

/** The option a kind's unavailable predicate is. */
const PREDICATES: Partial<Record<DateFieldKind, string>> = {
  date: 'isDateUnavailable',
  datetime: 'isDateUnavailable',
  month: 'isMonthUnavailable',
  year: 'isYearUnavailable',
}

/**
 * Where a root reads its options: its own inputs, or the picker that wraps it
 * (`DatePicker.Control`, `DateRangePicker.Input`). Each is read in a reactive context.
 */
export interface DateFieldRootSource<Value extends string = string> {
  value: () => Value | null | undefined
  defaultValue: () => Value | null | undefined
  locale: () => string
  forceLeadingZeros: () => boolean | undefined
  placeholderValue: () => string | undefined
  today: () => DateString | undefined
  timeZone: () => string | undefined
  autoAdvance: () => boolean
  segmentRole: () => DateFieldSegmentRole
  labels: () => Partial<DateFieldLabels> | undefined
  disabled: () => boolean
  readOnly: () => boolean
  required: () => boolean
  invalid: () => boolean
  name: () => string | undefined
  form: () => string | undefined
  inputRef: () => RefInput<HTMLInputElement>
  /** Whether an element focus moved to still counts as inside (a picker's popup). */
  isFocusInside: () => ((element: Element | null) => boolean) | undefined
  /** Reports a complete value or `null`; returns whether it is kept. */
  commit: (value: Value | null, details: DateFieldRootChangeEventDetails) => boolean
  incompleteChange: (parts: DateFieldParts, details: DateFieldRootChangeEventDetails) => void
}

/**
 * A picker part that is a segment field's Root (`DatePicker.Control`, `DateRangePicker.Input`):
 * the primitive of the kind the subclass says, with the options of `createSource` (the picker's)
 * in place of its inputs. The parts inside read it through `provideSegmentFieldOwner`.
 */
@Directive()
export abstract class DateFieldRootBase<
  Value extends string = string,
> extends SegmentFieldRootBase {
  /** The value, `null` for none. Use when controlled. */
  readonly value = input<Value | null | undefined>(undefined)
  /** The value when initially rendered. Use when uncontrolled. */
  readonly defaultValue = input<Value | null | undefined>(undefined)
  readonly className = input<ClassNameInput<DateFieldRootState>>(undefined)
  readonly styleFn = input<StyleInput<DateFieldRootState>>(undefined)
  /**
   * The value changed: a complete value, or `null` when a complete field loses a segment or is
   * cleared. Never a partial value; `details.cancel()` keeps the current one.
   */
  readonly valueChange = output<DateFieldValueChangeEvent<Value>>()

  /** `date`, `time`, `datetime`, `month` or `year`. */
  protected abstract readKind(): DateFieldKind
  /** The inputs the subclass declares. */
  protected abstract readKindInputs(): DateFieldKindInputs

  /** The root's options: the picker's. */
  protected abstract createSource(): DateFieldRootSource<Value>

  /** Whether the inputs the options read are bound; the root makes no model before. */
  protected readyGate(): (() => boolean) | undefined {
    return undefined
  }

  /** The inputs a subclass declares, which a static attribute of the host sets and is removed for. */
  protected hostSelectors(): readonly string[] {
    return []
  }

  /** Whether the part writes a default `aria-label`, so a DOM `aria-label` may be its own. */
  protected readonly writesDefaultLabel: boolean = false

  /** The group's own name: the consumer's `aria-label` (a picker part has a default). */
  protected ariaLabelSetting(external: string | undefined): string | undefined {
    return external
  }

  /** Called during construction, after the inputs: read through it, not from the inputs. */
  protected readonly opts: DateFieldRootSource<Value> = this.createSource()

  /** The Root the parts inside read: an instance of the kind's primitive. */
  readonly fieldRoot = createRoot(PRIMITIVES[this.readKind() as Exclude<DateFieldKind, 'duration'>])

  // The template's, not the DOM's: a hydrated host carries the server's computed names.
  private readonly label =
    inject(new HostAttributeToken('aria-label'), { optional: true }) ?? undefined
  private readonly labelledBy =
    inject(new HostAttributeToken('aria-labelledby'), { optional: true }) ?? undefined

  protected readonly part = injectPart(this.fieldRoot.primitive, 'root', this, {
    ...injectSegmentFieldRoot(this.fieldRoot.primitive, this, {
      root: this.fieldRoot,
      ready: this.readyGate(),
      value: {
        value: () => this.opts.value(),
        valueChange: {
          emit: ({ value, details }: DateFieldValueChangeEvent<Value>) =>
            this.opts.commit(value, details),
        },
      },
      inputRef: () => this.opts.inputRef(),
      ariaLabel: (observed) =>
        this.ariaLabelSetting(this.label ?? (this.writesDefaultLabel ? undefined : observed)),
      ariaLabelledBy: () => this.labelledBy,
      options: () => {
        const kind = this.readKindInputs()
        const opts = this.opts
        const predicate = PREDICATES[this.readKind()]
        return {
          defaultValue: opts.defaultValue(),
          min: kind.min,
          max: kind.max,
          step: kind.step,
          hourCycle: kind.hourCycle,
          granularity: kind.granularity,
          autoComplete: kind.autoComplete,
          ...(predicate && { [predicate]: kind.isDateUnavailable }),
          locale: opts.locale(),
          forceLeadingZeros: opts.forceLeadingZeros(),
          placeholderValue: opts.placeholderValue(),
          today: opts.today(),
          timeZone: opts.timeZone(),
          autoAdvance: opts.autoAdvance(),
          segmentRole: opts.segmentRole(),
          labels: opts.labels(),
          disabled: opts.disabled(),
          readOnly: opts.readOnly(),
          required: opts.required(),
          invalid: opts.invalid(),
          name: opts.name(),
          form: opts.form(),
          isFocusInside: opts.isFocusInside(),
          onIncompleteChange: (parts: DateFieldParts, details: DateFieldRootChangeEventDetails) =>
            opts.incompleteChange(parts, details),
        }
      },
    }),
    replaced: this.hostSelectors(),
  })

  readonly state = this.part.state as Signal<DateFieldRootState>

  /** The controller of the segments. */
  get controller(): DateFieldController {
    return (instanceOf(this.fieldRoot).api as unknown as SegmentFieldApi).controller
  }
}
