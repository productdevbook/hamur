import { Directive, ElementRef, effect, inject, untracked } from '@angular/core'
import { getCascaderPopupAttrs, getCascaderTriggerAttrs } from '@hamur/ui-dom/cascader'
import { provideDefaultInputs } from '../internals/defaultInputs'
import { providePopupPortal } from '../internals/primitive-popup'
import { providePopupPositioner } from '../internals/primitive-popup-anchored'
import { withAdded } from '../internals/popupAdded'
import type { PartHooks } from '../internals/primitive'
import {
  PopoverArrow,
  PopoverBackdrop,
  PopoverPopup,
  PopoverPortal,
  PopoverPositioner,
  PopoverTrigger,
} from '../popover/parts'
import { CASCADER_POPUP, cascaderOf } from './cascaderParts'

/**
 * A button that opens the popup and shows the value: a `combobox` whose popup is a `tree`. Enter,
 * Space and the arrows open it. Apply it to a `button`.
 */
@Directive({ selector: '[hamurCascaderTrigger]', exportAs: 'hamurCascaderTrigger' })
export class CascaderTrigger extends PopoverTrigger {
  protected partHooks(): PartHooks {
    const cascader = cascaderOf(this, 'Trigger')
    return withAdded(
      {
        props: () => ({
          disabled: (cascader.ready() && cascader.trigger().disabled) || this.disabled(),
        }),
      },
      () => {
        if (!cascader.ready()) return {}
        void cascader.trigger()
        const { disabled: _disabled, ...attrs } = getCascaderTriggerAttrs(cascader.instance(), {
          disabled: this.disabled(),
        })
        return {
          ...attrs,
          onKeyDown: (event: KeyboardEvent) =>
            cascader.api().triggerKeyDown(event, untracked(this.disabled)),
          onFocus: () => cascader.api().triggerFocus(),
          onBlur: (event: FocusEvent) => cascader.api().triggerBlur(event),
        }
      },
    )
  }

  constructor() {
    super()
    const cascader = cascaderOf(this, 'Trigger')
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    effect((onCleanup) => {
      if (!cascader.ready()) return
      untracked(() => cascader.api().setTrigger(host))
      onCleanup(() => cascader.api().setTrigger(null))
    })
  }

  // Outside a Root the Trigger warns and renders nothing, where a Popover trigger throws.
  override ngOnInit() {
    if (cascaderOf(this, 'Trigger').root) super.ngOnInit()
  }
}

/** Renders the popup in a `div` appended to the container while it is mounted: `Popover.Portal`. Apply it to an `ng-template`. */
@Directive({
  selector: 'ng-template[hamurCascaderPortal]',
  exportAs: 'hamurCascaderPortal',
  providers: [providePopupPortal(() => CascaderPortal)],
})
export class CascaderPortal extends PopoverPortal {}

/** A backdrop behind the popup: `Popover.Backdrop`. Apply it to a `div` inside the portal. */
@Directive({ selector: '[hamurCascaderBackdrop]', exportAs: 'hamurCascaderBackdrop' })
export class CascaderBackdrop extends PopoverBackdrop {}

/** Positions the popup against the trigger, aligned to its start. Apply it to a `div` inside the portal. */
@Directive({
  selector: '[hamurCascaderPositioner]',
  exportAs: 'hamurCascaderPositioner',
  providers: [
    providePopupPositioner(() => CascaderPositioner),
    provideDefaultInputs(CascaderPositioner, { align: 'start' }),
  ],
})
export class CascaderPositioner extends PopoverPositioner {}

/**
 * The popup that holds the columns. Focus moves to the Input when there is one, else to the
 * highlighted item. Tab closes it. Apply it to a `div` inside the positioner.
 */
@Directive({
  selector: '[hamurCascaderPopup]',
  exportAs: 'hamurCascaderPopup',
  providers: [{ provide: CASCADER_POPUP, useValue: true }],
})
export class CascaderPopup extends PopoverPopup {
  protected partHooks(): PartHooks {
    const cascader = cascaderOf(this, 'Popup')
    if (!cascader.root) return { root: null }
    return withAdded(
      {
        props: () => ({
          initialFocus: getCascaderPopupAttrs(cascader.instance(), {
            initialFocus: this.initialFocus(),
          }).initialFocus,
        }),
      },
      () => ({ onKeyDown: (event: KeyboardEvent) => cascader.api().popupKeyDown(event) }),
    )
  }
}

/** An arrow pointing at the trigger: `Popover.Arrow`. Apply it to a `div` inside the positioner. */
@Directive({ selector: '[hamurCascaderArrow]', exportAs: 'hamurCascaderArrow' })
export class CascaderArrow extends PopoverArrow {}
