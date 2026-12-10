import { Directive, input } from '@angular/core'
import { PickerRootBase } from '../date-picker/PickerRoot'

/**
 * What the cascader's Root extends: the pickers' Popover root, modal by default as Cascader is.
 */
@Directive()
export abstract class CascaderRootBase extends PickerRootBase {
  /** Whether the rest of the page is inert while the popup is open. */
  override readonly modal = input<boolean | 'trap-focus'>(true)
}
