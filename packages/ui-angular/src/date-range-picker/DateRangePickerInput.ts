import { Directive, effect, input, untracked } from '@angular/core'
import type { Signal } from '@angular/core'
import type { DateFieldKind } from '@hamur/ui-core'
import { DateFieldRootBase } from '../date-field/DateFieldRoot'
import type { DateFieldKindInputs, DateFieldRootSource } from '../date-field/DateFieldRoot'
import { provideSegmentFieldOwner } from '../date-field/segmentFieldParts'
import { provideMutedField } from '../date-picker/context'
import {
  pickerFieldKindOf,
  pickerFieldSource,
  pickerKindInputs,
} from '../date-picker/DatePickerParts'
import { pickerOf } from '../date-picker/pickerParts'
/**
 * One of the two inputs of the range: a group named "Start date" or "End date" that holds the
 * segments. It is a DateField root that takes the Field's state but registers nothing in it (the
 * Control does the Field's work); its hidden input is named `name-start` or `name-end`. An end
 * typed before the start is not swapped: the end input is invalid and the Field shows "End date
 * is before start date". Apply it to a `div` and put a `hamurDateFieldInput` inside it: upstream's
 * Input renders that element itself.
 */
@Directive({
  selector:
    '[hamurDateRangePickerInput], [hamurMonthRangePickerInput], [hamurYearRangePickerInput], [hamurTimeRangePickerInput]',
  exportAs: 'hamurDateRangePickerInput',
  providers: [...provideSegmentFieldOwner(() => DateRangePickerInput), ...provideMutedField(true)],
  host: { '[attr.data-type]': 'type()' },
})
export class DateRangePickerInput extends DateFieldRootBase<string> {
  /** Which end of the range the input edits. */
  readonly type = input<'start' | 'end', 'start' | 'end' | undefined>('start', {
    transform: (value) => value ?? 'start',
  })

  private fieldProps: Signal<Record<string, any>> | undefined

  protected createSource(): DateFieldRootSource<string> {
    const { source, props } = pickerFieldSource(this, () => this.type())
    this.fieldProps = props
    return source
  }

  protected override readyGate() {
    return pickerOf(this).ready
  }

  protected readKind(): DateFieldKind {
    return pickerFieldKindOf(this)
  }

  protected readKindInputs(): DateFieldKindInputs {
    return pickerKindInputs(this.fieldProps!())
  }

  protected override hostSelectors() {
    // `type` is an input of this class, which the base reads before the class's fields exist: it
    // is named here, so a static `type="end"` does not reach the `div`.
    return ['type']
  }

  protected override readonly writesDefaultLabel = true

  protected override ariaLabelSetting(external: string | undefined) {
    return external ?? this.fieldProps!()['aria-label']
  }

  constructor() {
    super()
    // Hands the input's controller to Clear, which clears both inputs.
    const picker = pickerOf(this)
    effect((onCleanup) => {
      const which = this.type()
      const release = untracked(() => picker.api().registerInput(which, this.controller))
      onCleanup(release)
    })
  }
}
