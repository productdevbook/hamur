import { Directive, TemplateRef, ViewContainerRef, effect, inject, untracked } from '@angular/core'
import type { EmbeddedViewRef } from '@angular/core'
import { DateFieldInput } from './parts'
import type { DateFieldInputContentContext } from './types'

/**
 * The content of an `Input` as a template: `<ng-template hamurDateFieldInputContent let-segments>`,
 * with `segments` following the model.
 */
@Directive({
  selector:
    'ng-template[hamurDateFieldInputContent], ng-template[hamurTimeFieldInputContent], ng-template[hamurDateTimeFieldInputContent], ng-template[hamurMonthFieldInputContent], ng-template[hamurYearFieldInputContent], ng-template[hamurDatePickerInputContent], ng-template[hamurMonthPickerInputContent], ng-template[hamurYearPickerInputContent]',
  exportAs: 'hamurDateFieldInputContent',
})
export class DateFieldInputContent {
  static ngTemplateContextGuard(
    _directive: DateFieldInputContent,
    _context: unknown,
  ): _context is DateFieldInputContentContext {
    return true
  }

  constructor() {
    const template = inject<TemplateRef<DateFieldInputContentContext>>(TemplateRef)
    const container = inject(ViewContainerRef)
    const owner = inject(DateFieldInput, { optional: true })
    if (!owner) {
      throw new Error(
        'Base UI: DateFieldInput is missing. hamurDateFieldInputContent must be placed within hamurDateFieldInput.',
      )
    }
    let view: EmbeddedViewRef<DateFieldInputContentContext> | undefined
    effect(() => {
      const segments = owner.segments()
      const context: DateFieldInputContentContext = { $implicit: segments, segments }
      untracked(() => {
        if (!view) {
          view = container.createEmbeddedView(template, context)
        } else {
          Object.assign(view.context, context)
        }
        view.detectChanges()
      })
    })
  }
}
