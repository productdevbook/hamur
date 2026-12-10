import {
  Directive,
  ElementRef,
  TemplateRef,
  ViewContainerRef,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core'
import type { EmbeddedViewRef, Signal } from '@angular/core'
import type { Week } from '@hamur/ui-core'
import {
  getWeekPickerCalendarProps,
  getWeekPickerCloseLabel,
  getWeekPickerPopupAttrs,
  getWeekPickerTriggerAttrs,
} from '@hamur/ui-dom/week-picker'
import { weekCalendarPrimitive } from '@hamur/ui-dom/week-calendar'
import { provideMutedField } from '../date-picker/context'
import { provideDefaultInputs } from '../internals/defaultInputs'
import type { ClassNameInput, StyleInput } from '../internals/hostProps'
import { createRoot, injectPart } from '../internals/primitive'
import { providePopupPortal } from '../internals/primitive-popup'
import { providePopupPositioner } from '../internals/primitive-popup-anchored'
import { withAdded } from '../internals/popupAdded'
import type { PartHooks } from '../internals/primitive'
import {
  PopoverClose,
  PopoverPopup,
  PopoverPortal,
  PopoverPositioner,
  PopoverTrigger,
} from '../popover/parts'
import {
  injectWeekCalendarRoot,
  provideWeekCalendarOwner,
} from '../week-calendar/weekCalendarParts'
import { WeekCalendarRootBase } from '../week-calendar/parts'
import type { WeekCalendarRootState } from '../week-calendar/parts'
import { injectWeekPickerWeek, weekPickerOf } from './weekPickerParts'

/**
 * The button that shows the chosen week and opens the popup. It is named by the Field label and
 * its own text (a `hamurWeekPickerValue` inside it), and `aria-disabled` while the picker is read
 * only. Apply it to a `button`.
 */
@Directive({ selector: '[hamurWeekPickerTrigger]', exportAs: 'hamurWeekPickerTrigger' })
export class WeekPickerTrigger extends PopoverTrigger {
  protected partHooks(): PartHooks {
    const picker = weekPickerOf(this)
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    const label = host.getAttribute('aria-label') ?? undefined
    const labelledBy = host.getAttribute('aria-labelledby') ?? undefined
    return withAdded(
      {
        props: () => {
          const [state, options] = picker.view()
          return { disabled: Boolean(state.field.disabled || options.disabled) || this.disabled() }
        },
      },
      () => {
        if (!picker.ready()) return {}
        const { disabled: _disabled, ...attrs } = getWeekPickerTriggerAttrs(
          picker.instance(),
          { 'aria-label': label, 'aria-labelledby': labelledBy, disabled: this.disabled() },
          picker.view(),
        )
        return {
          ...attrs,
          onFocus: () => picker.api().triggerFocus(),
          onBlur: (event: FocusEvent) =>
            picker.api().triggerBlur(event.relatedTarget as Element | null),
        }
      },
    )
  }

  constructor() {
    super()
    const picker = weekPickerOf(this)
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    effect((onCleanup) => {
      untracked(() => picker.api().setTrigger(host))
      onCleanup(() => picker.api().setTrigger(null))
    })
  }
}

/** The context of `<ng-template hamurWeekPickerValueContent let-week>`. */
export interface WeekPickerValueContentContext {
  $implicit: Week | null
}

/**
 * The content of a value as a template: `<ng-template hamurWeekPickerValueContent let-week>`, with
 * `week` the chosen `Week`, or `null`.
 */
@Directive({
  selector: 'ng-template[hamurWeekPickerValueContent]',
  exportAs: 'hamurWeekPickerValueContent',
})
export class WeekPickerValueContent {
  static ngTemplateContextGuard(
    _directive: WeekPickerValueContent,
    _context: unknown,
  ): _context is WeekPickerValueContentContext {
    return true
  }

  constructor() {
    const template = inject<TemplateRef<WeekPickerValueContentContext>>(TemplateRef)
    const container = inject(ViewContainerRef)
    const week = injectWeekPickerWeek()
    let view: EmbeddedViewRef<WeekPickerValueContentContext> | undefined
    effect(() => {
      const current = week()
      untracked(() => {
        if (!view) {
          view = container.createEmbeddedView(template, { $implicit: current })
        } else {
          view.context.$implicit = current
        }
        view.detectChanges()
      })
    })
  }
}

/**
 * Renders the popup in a `div` appended to the container while it is mounted: `Popover.Portal`.
 * Apply it to an `ng-template`.
 */
@Directive({
  selector: 'ng-template[hamurWeekPickerPortal]',
  exportAs: 'hamurWeekPickerPortal',
  providers: [providePopupPortal(() => WeekPickerPortal)],
})
export class WeekPickerPortal extends PopoverPortal {}

/**
 * Positions the popup against the trigger, aligned to its start. Apply it to a `div` inside the
 * portal.
 */
@Directive({
  selector: '[hamurWeekPickerPositioner]',
  exportAs: 'hamurWeekPickerPositioner',
  providers: [
    providePopupPositioner(() => WeekPickerPositioner),
    provideDefaultInputs(WeekPickerPositioner, { align: 'start' }),
  ],
})
export class WeekPickerPositioner extends PopoverPositioner {
  constructor() {
    super()
    weekPickerOf(this)
  }
}

/**
 * The dialog that holds the calendar. It is named "Choose week" unless named. Focus moves to the
 * tab stop row when it opens and returns to the trigger when it closes. Apply it to a `div` inside
 * the positioner.
 */
@Directive({
  selector: '[hamurWeekPickerPopup]',
  exportAs: 'hamurWeekPickerPopup',
})
export class WeekPickerPopup extends PopoverPopup {
  // The consumer's names, read before the part writes the host (its effects run later).
  private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private readonly labelledBy = this.hostElement.getAttribute('aria-labelledby') ?? undefined
  private readonly ariaLabel = this.hostElement.getAttribute('aria-label') ?? undefined

  private popupAttrs() {
    const picker = weekPickerOf(this)
    return getWeekPickerPopupAttrs(
      picker.instance(),
      {
        'aria-label': this.ariaLabel,
        'aria-labelledby': this.labelledBy,
        initialFocus: this.initialFocus(),
        finalFocus: this.finalFocus(),
      },
      picker.view(),
    )
  }

  protected partHooks(): PartHooks {
    const picker = weekPickerOf(this)
    return withAdded(
      {
        props: () => {
          const { initialFocus, finalFocus } = this.popupAttrs()
          return { initialFocus, finalFocus }
        },
      },
      () => {
        const { initialFocus: _initial, finalFocus: _final, ...attrs } = this.popupAttrs()
        return {
          ...attrs,
          onFocusOut: (event: FocusEvent) =>
            picker
              .api()
              .popupBlur(event.currentTarget as Element, event.relatedTarget as Element | null),
        }
      },
    )
  }

  constructor() {
    super()
    weekPickerOf(this)
  }
}

/**
 * The calendar of the popup: `WeekCalendar.Root` wired to the picker's value, rule, limits, locale
 * and visible month, named by the popup's label. Its content is the WeekCalendar parts. It takes
 * no part in the Field and renders no hidden input: the root submits and validates the value.
 * Apply it to a `div`.
 */
@Directive({
  selector: '[hamurWeekPickerCalendar]',
  exportAs: 'hamurWeekPickerCalendar',
  providers: [...provideWeekCalendarOwner(() => WeekPickerCalendar), ...provideMutedField(false)],
})
export class WeekPickerCalendar extends WeekCalendarRootBase {
  readonly className = input<ClassNameInput<WeekCalendarRootState>>(undefined)
  readonly styleFn = input<StyleInput<WeekCalendarRootState>>(undefined)

  // The consumer's name, read before the part writes the host (its effects run later).
  private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private readonly hasName =
    this.hostElement.hasAttribute('aria-label') || this.hostElement.hasAttribute('aria-labelledby')
  private readonly picker = weekPickerOf(this)

  /** The Root the parts inside read: an instance of the week calendar's primitive. */
  readonly fieldRoot = createRoot(weekCalendarPrimitive)

  protected readonly part = injectPart(
    weekCalendarPrimitive,
    'root',
    this,
    injectWeekCalendarRoot(this, {
      root: this.fieldRoot,
      hiddenInput: false,
      options: () => {
        const { 'aria-label': _label, ...rest } = getWeekPickerCalendarProps(
          this.picker.instance(),
          this.hasName,
          this.picker.view(),
        )
        return rest
      },
    }),
  )
  readonly state = this.part.state as Signal<WeekCalendarRootState>

  constructor() {
    super()
    // The Root has no `aria-label` attribute of its own: the popup's name is written unless the template names it.
    effect(() => {
      const label = getWeekPickerCalendarProps(
        this.picker.instance(),
        this.hasName,
        this.picker.view(),
      )['aria-label'] as string | undefined
      untracked(() => {
        if (label) this.hostElement.setAttribute('aria-label', label)
      })
    })
  }
}

/** Closes the popup: `Popover.Close`, named "Close" unless named. Apply it to a `button`. */
@Directive({ selector: '[hamurWeekPickerClose]', exportAs: 'hamurWeekPickerClose' })
export class WeekPickerClose extends PopoverClose {
  private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private readonly named = {
    'aria-label': this.hostElement.getAttribute('aria-label') ?? undefined,
    'aria-labelledby': this.hostElement.getAttribute('aria-labelledby') ?? undefined,
  }

  protected partHooks(): PartHooks {
    const picker = weekPickerOf(this)
    return withAdded({}, () => ({
      'aria-label': getWeekPickerCloseLabel(picker.model(), this.named),
    }))
  }

  constructor() {
    super()
    weekPickerOf(this)
  }
}
