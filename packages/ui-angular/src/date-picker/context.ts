import { inject } from '@angular/core'
import { NoField } from '../internals/fieldContext'
import type { AnyFieldContext, FieldContext } from '../internals/fieldContext'
import { LABELABLE, Labelable } from '../internals/labelable'
import { FIELD_CONTEXT } from '../internals/fieldContext'

/**
 * A Field context that registers nothing: a part inside a picker that is a field control of its
 * own (the calendar, a range input) must not take part in the Field, which the picker's control
 * does. `real` gives the Field's state and disabled to the part (the range inputs); without it
 * the part reads the idle state (the calendar).
 */
function createMutedField(real: AnyFieldContext | null): FieldContext {
  const muted = new NoField()
  if (real) {
    Object.assign(muted, { state: real.state, disabled: real.disabled })
  }
  return muted as unknown as FieldContext
}

/** The providers of a part that takes no part in the Field: a muted Field and no label. */
export function provideMutedField(readState: boolean) {
  return [
    {
      provide: FIELD_CONTEXT,
      useFactory: () =>
        createMutedField(
          readState ? inject(FIELD_CONTEXT, { optional: true, skipSelf: true }) : null,
        ),
    },
    { provide: LABELABLE, useFactory: () => new Labelable(null, false) },
  ]
}
