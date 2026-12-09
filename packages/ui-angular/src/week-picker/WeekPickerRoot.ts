import { Directive } from '@angular/core'
import { PickerRootBase } from '../date-picker/PickerRoot'

/** What the week picker's Root extends: the pickers' Popover root. */
@Directive()
export abstract class WeekPickerRootBase extends PickerRootBase {}
