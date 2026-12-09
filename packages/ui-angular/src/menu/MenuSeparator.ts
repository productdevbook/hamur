import { Directive } from '@angular/core'
import { primitive as PRIMITIVE } from '@hamur/ui-core/separator/primitive'
import { providePrimitive } from '../internals/primitive'
import { Separator } from '../separator'

export interface MenuSeparatorState {
  orientation: 'horizontal' | 'vertical'
}

/** A separator element accessible to screen readers: Separator's part. Apply to a `div`. */
@Directive({
  selector: '[hamurMenuSeparator]',
  exportAs: 'hamurMenuSeparator',
  providers: [providePrimitive(PRIMITIVE)],
})
export class MenuSeparator extends Separator {}
