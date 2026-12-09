import { Directive, input } from '@angular/core'
import { PickerRootBase } from '../date-picker/PickerRoot'

/**
 * What the tree select's Root extends: the pickers' Popover root, modal by default as TreeSelect
 * is.
 */
@Directive()
export abstract class TreeSelectRootBase extends PickerRootBase {
  override readonly modal = input<boolean | 'trap-focus'>(true)
}
