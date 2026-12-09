import { Directive, TemplateRef, ViewContainerRef, effect, inject, untracked } from '@angular/core'
import type { EmbeddedViewRef } from '@angular/core'
import type { SchedulerAgendaData, SchedulerGridData } from '@hamur/ui-core'
import { SchedulerAgenda, SchedulerGrid } from './parts'

/** The context of `<ng-template hamurSchedulerGridContent let-grid>`. */
export interface SchedulerGridContentContext {
  $implicit: SchedulerGridData
}

/**
 * The content of the Grid as a template: `<ng-template hamurSchedulerGridContent let-grid>`, with
 * `grid` following the model.
 */
@Directive({
  selector: 'ng-template[hamurSchedulerGridContent]',
  exportAs: 'hamurSchedulerGridContent',
})
export class SchedulerGridContent {
  static ngTemplateContextGuard(
    _directive: SchedulerGridContent,
    _context: unknown,
  ): _context is SchedulerGridContentContext {
    return true
  }

  constructor() {
    const template = inject<TemplateRef<SchedulerGridContentContext>>(TemplateRef)
    const container = inject(ViewContainerRef)
    const grid = inject(SchedulerGrid, { optional: true })
    if (!grid) {
      throw new Error(
        'Base UI: SchedulerGrid is missing, so the template has no model to render. ' +
          'Place hamurSchedulerGridContent within hamurSchedulerGrid.',
      )
    }
    let view: EmbeddedViewRef<SchedulerGridContentContext> | undefined
    effect(() => {
      const data = grid.data()
      untracked(() => {
        if (!view) {
          view = container.createEmbeddedView(template, { $implicit: data })
        } else {
          view.context.$implicit = data
        }
        view.detectChanges()
      })
    })
  }
}

/** The context of `<ng-template hamurSchedulerAgendaContent let-agenda>`. */
export interface SchedulerAgendaContentContext {
  $implicit: SchedulerAgendaData
}

/**
 * The content of the Agenda as a template: `<ng-template hamurSchedulerAgendaContent let-agenda>`,
 * with `agenda` following the model.
 */
@Directive({
  selector: 'ng-template[hamurSchedulerAgendaContent]',
  exportAs: 'hamurSchedulerAgendaContent',
})
export class SchedulerAgendaContent {
  static ngTemplateContextGuard(
    _directive: SchedulerAgendaContent,
    _context: unknown,
  ): _context is SchedulerAgendaContentContext {
    return true
  }

  constructor() {
    const template = inject<TemplateRef<SchedulerAgendaContentContext>>(TemplateRef)
    const container = inject(ViewContainerRef)
    const agenda = inject(SchedulerAgenda, { optional: true })
    if (!agenda) {
      throw new Error(
        'Base UI: SchedulerAgenda is missing, so the template has no model to render. ' +
          'Place hamurSchedulerAgendaContent within hamurSchedulerAgenda.',
      )
    }
    let view: EmbeddedViewRef<SchedulerAgendaContentContext> | undefined
    effect(() => {
      const data = agenda.data()
      untracked(() => {
        if (!view) {
          view = container.createEmbeddedView(template, { $implicit: data })
        } else {
          view.context.$implicit = data
        }
        view.detectChanges()
      })
    })
  }
}
