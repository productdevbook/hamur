import {
  Directive,
  TemplateRef,
  ViewContainerRef,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core'
import type { EmbeddedViewRef } from '@angular/core'
import { getTimePickerColumnView, getTimePickerListView } from '@hamur/ui-dom/time-picker-primitive'
import { injectModel } from '../internals/instanceModel'
import { injectPicker } from '../date-picker/pickerParts'
import { TimePickerColumn, TimePickerList } from './parts'
import type { TimePickerOptionsContext } from './types'

/**
 * The options of the List or of a Column as a template: `<ng-template hamurTimePickerOptions
 * let-options>` (also `let-empty="empty"`), each rendered with `hamurTimePickerOption`.
 */
@Directive({
  selector: 'ng-template[hamurTimePickerOptions]',
  exportAs: 'hamurTimePickerOptions',
})
export class TimePickerOptions {
  static ngTemplateContextGuard(
    _directive: TimePickerOptions,
    _context: unknown,
  ): _context is TimePickerOptionsContext {
    return true
  }

  constructor() {
    const list = inject(TimePickerList, { optional: true })
    const column = inject(TimePickerColumn, { optional: true })
    if (!list && !column) {
      throw new Error(
        'Base UI: TimePickerListContext is missing. hamurTimePickerOptions must be placed within hamurTimePickerList or hamurTimePickerColumn.',
      )
    }
    const root = injectPicker()
    const template = inject<TemplateRef<TimePickerOptionsContext>>(TemplateRef)
    const container = inject(ViewContainerRef)
    const props = computed(() =>
      column
        ? { type: column.type(), step: column.step(), hideUnavailable: column.hideUnavailable() }
        : { step: list!.step(), hideUnavailable: list!.hideUnavailable() },
    )
    const view = injectModel(root, (state, options) => {
      const { type, ...rest } = props() as {
        type?: unknown
        step?: number
        hideUnavailable?: boolean
      }
      return column
        ? getTimePickerColumnView(state, options, type as never, rest)
        : getTimePickerListView(state, options, rest)
    })
    let embedded: EmbeddedViewRef<TimePickerOptionsContext> | undefined
    effect(() => {
      const { options, empty } = view().value
      untracked(() => {
        const context = { $implicit: options, options, empty }
        if (!embedded) embedded = container.createEmbeddedView(template, context)
        else Object.assign(embedded.context, context)
        embedded.detectChanges()
      })
    })
  }
}
