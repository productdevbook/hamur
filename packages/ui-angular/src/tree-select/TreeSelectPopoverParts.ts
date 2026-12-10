import { Directive, ElementRef, effect, inject, untracked } from '@angular/core'
import { getTreeSelectPopupAttrs, getTreeSelectTriggerAttrs } from '@hamur/ui-dom/tree-select'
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
import { treeSelectOf } from './treeSelectParts'

/**
 * The button that opens the popup: a `combobox` with `aria-haspopup="tree"`, named by the Field
 * label. Down and Up open it. Apply it to a `button`.
 */
@Directive({ selector: '[hamurTreeSelectTrigger]', exportAs: 'hamurTreeSelectTrigger' })
export class TreeSelectTrigger extends PopoverTrigger {
  protected partHooks(): PartHooks {
    const select = treeSelectOf(this)
    return withAdded(
      {
        props: () => ({
          disabled: (select.ready() && select.trigger().disabled) || this.disabled(),
        }),
      },
      () => {
        if (!select.ready()) return {}
        void select.trigger()
        const { disabled: _disabled, ...attrs } = getTreeSelectTriggerAttrs(select.instance(), {
          disabled: this.disabled(),
        })
        return {
          ...attrs,
          onKeyDown: (event: KeyboardEvent) =>
            select.api().triggerKeyDown(event, untracked(this.disabled)),
        }
      },
    )
  }

  constructor() {
    super()
    const select = treeSelectOf(this)
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    effect((onCleanup) => {
      if (!select.ready()) return
      untracked(() => select.api().setTrigger(host))
      onCleanup(() => select.api().setTrigger(null))
    })
  }
}

/** Renders the popup in a `div` appended to the container while it is mounted: `Popover.Portal`. Apply it to an `ng-template`. */
@Directive({
  selector: 'ng-template[hamurTreeSelectPortal]',
  exportAs: 'hamurTreeSelectPortal',
  providers: [providePopupPortal(() => TreeSelectPortal)],
})
export class TreeSelectPortal extends PopoverPortal {}

/** A backdrop behind the popup: `Popover.Backdrop`. Apply it to a `div` inside the portal. */
@Directive({ selector: '[hamurTreeSelectBackdrop]', exportAs: 'hamurTreeSelectBackdrop' })
export class TreeSelectBackdrop extends PopoverBackdrop {}

/** Positions the popup against the trigger, aligned to its start. Apply it to a `div` inside the portal. */
@Directive({
  selector: '[hamurTreeSelectPositioner]',
  exportAs: 'hamurTreeSelectPositioner',
  providers: [
    providePopupPositioner(() => TreeSelectPositioner),
    provideDefaultInputs(TreeSelectPositioner, { align: 'start' }),
  ],
})
export class TreeSelectPositioner extends PopoverPositioner {}

/**
 * The popup that holds the tree. Focus moves to the Input when there is one, else to the selected
 * item (or its nearest visible ancestor, else the first item). Tab closes it. Apply it to a `div`
 * inside the positioner.
 */
@Directive({ selector: '[hamurTreeSelectPopup]', exportAs: 'hamurTreeSelectPopup' })
export class TreeSelectPopup extends PopoverPopup {
  protected partHooks(): PartHooks {
    const select = treeSelectOf(this)
    return withAdded(
      {
        props: () => ({
          initialFocus: getTreeSelectPopupAttrs(select.instance(), {
            initialFocus: this.initialFocus(),
          }).initialFocus,
        }),
      },
      () => ({ onKeyDown: (event: KeyboardEvent) => select.api().popupKeyDown(event) }),
    )
  }
}

/** An arrow pointing at the trigger: `Popover.Arrow`. Apply it to a `div` inside the positioner. */
@Directive({ selector: '[hamurTreeSelectArrow]', exportAs: 'hamurTreeSelectArrow' })
export class TreeSelectArrow extends PopoverArrow {}
