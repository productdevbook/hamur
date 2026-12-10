import {
  Directive,
  type OnInit,
  booleanAttribute,
  computed,
  input,
  output,
  signal,
} from '@angular/core'
import type { Provider, Signal } from '@angular/core'
import { popoverPrimitive } from '@hamur/ui-dom/popover'
import { pickerPopoverOf } from '@hamur/ui-dom/picker-primitive'
import type { PickerPopover, PickerPopoverStore } from '@hamur/ui-dom/picker-primitive'
import type { PopoverRuntime } from '@hamur/ui-dom/popups/popoverRuntime'
import { injectModel } from './instanceModel'
import { injectRoot, providePrimitive } from './primitive'
import { injectPopupPart, providePopupRoot } from './primitive-popup'

export interface PopoverChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export interface PopoverOpenChangeEvent {
  open: boolean
  details: PopoverChangeEventDetails
}

export interface PopoverRootActions {
  unmount: () => void
  close: () => void
}

/** The providers of a Root that is a Popover root for its Trigger and popup (the pickers' Roots). */
export const providePopoverRoot: Provider[] = [
  providePrimitive(popoverPrimitive),
  ...providePopupRoot(popoverPrimitive),
]

/**
 * The Popover side of a picker's Root: the open state, its changes and the store the Trigger,
 * Portal, Positioner and Popup of the picker open through. The Root has no element, so this is the
 * popup layer's Root part without one (`injectPopupPart`).
 */
@Directive()
export abstract class PickerPopoverRoot implements OnInit {
  /** Whether the popup is open. Controlled when defined at first. */
  readonly open = input<boolean | undefined>(undefined)
  readonly defaultOpen = input(false, { transform: booleanAttribute })
  /**
   * Whether the popup is modal. `true` locks page scroll and disables outside pointer events;
   * `'trap-focus'` traps focus without locking scroll.
   */
  readonly modal = input<boolean | 'trap-focus'>(false)
  /** Receives `{ unmount, close }`. */
  readonly actionsRef = input<{ current: PopoverRootActions | null } | undefined>(undefined)

  readonly openChange = output<PopoverOpenChangeEvent>()
  readonly openChangeComplete = output<boolean>()

  /** Whether the Root's inputs are bound: nothing reads the open state before. */
  readonly bound = signal(false)

  private readonly popover = injectPopupPart(popoverPrimitive, null, this, {
    options: () => ({
      onOpenChange: (open: boolean, details: PopoverChangeEventDetails) =>
        this.handleOpenChange(open, details),
      onOpenChangeComplete: (open: boolean) => this.handleOpenChangeComplete(open),
    }),
  })
  private readonly openModel = injectModel(
    injectRoot(popoverPrimitive),
    (state: { open: boolean }) => state.open,
  )

  /** The payload of the trigger that opened the popup. */
  readonly payload: Signal<unknown> = this.popover.payload
  /** Whether the popup is open, `false` until the inputs are bound. */
  readonly isOpen: Signal<boolean> = computed(() => this.bound() && this.openModel().value)

  /** The `popover` option of the picker: the store is read when the picker uses it, not before the inputs are bound. */
  readonly link: PickerPopover = (() => {
    const link = () => pickerPopoverOf(this.store as unknown as PickerPopoverStore)
    return {
      getPopup: () => link().getPopup(),
      setOpen: (open: boolean, details: object) => link().setOpen(open, details),
      get inside() {
        return link().inside
      },
    }
  })()

  /** The popup's store; reading it wakes a closed popup. */
  get store(): PopoverRuntime['store'] {
    return this.popover.store() as PopoverRuntime['store']
  }

  ngOnInit() {
    this.bound.set(true)
  }

  /** Reports an open change; `details.cancel()` keeps the state. */
  protected handleOpenChange(open: boolean, details: PopoverChangeEventDetails) {
    this.openChange.emit({ open, details })
  }

  protected handleOpenChangeComplete(open: boolean) {
    this.openChangeComplete.emit(open)
  }
}
