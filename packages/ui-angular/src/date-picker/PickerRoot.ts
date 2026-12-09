import { Directive } from '@angular/core'
import type { PickerApi } from '@hamur/ui-dom/picker-primitive'
import { instanceOf } from '../internals/primitive'
import type { Root } from '../internals/primitive'
import { PickerPopoverRoot } from '../internals/pickerPopover'
import type { PopoverChangeEventDetails } from '../internals/pickerPopover'

/**
 * What the six pickers' and WeekPicker's Roots share: the Popover root they extend. The picker's
 * primitive runs `openChange` around the author's `openChange` output: a canceled request calls no
 * handler.
 */
@Directive()
export abstract class PickerRootBase extends PickerPopoverRoot {
  private picker: Root | undefined

  /** Hands the Root the picker's instance (its hook calls it). */
  bindPicker(root: Root) {
    this.picker = root
  }

  protected override handleOpenChange(open: boolean, details: PopoverChangeEventDetails) {
    const root = this.picker
    if (!root) {
      super.handleOpenChange(open, details)
      return
    }
    ;(instanceOf(root).api as unknown as PickerApi).openChange(open, details, (next, nextDetails) =>
      super.handleOpenChange(next, nextDetails),
    )
  }

  protected override handleOpenChangeComplete(open: boolean) {
    const api = this.picker && (instanceOf(this.picker).api as unknown as Partial<PickerApi>)
    // The week picker, the tree select and the cascader have no such step.
    if (!api?.openChangeComplete) {
      super.handleOpenChangeComplete(open)
      return
    }
    api.openChangeComplete(open, (next) => super.handleOpenChangeComplete(next))
  }
}
