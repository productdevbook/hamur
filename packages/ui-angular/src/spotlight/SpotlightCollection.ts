import { Directive } from '@angular/core'
import { ComboboxCollection } from '../combobox/ComboboxCollection'
import { injectSpotlightCommandPart } from './spotlightParts'

/**
 * Renders the template for each filtered command (or each command of the enclosing
 * `Spotlight.Group`): `<ng-template hamurSpotlightCollection let-item let-index="index">`.
 */
@Directive({
  selector: 'ng-template[hamurSpotlightCollection]',
  exportAs: 'hamurSpotlightCollection',
})
export class SpotlightCollection extends ComboboxCollection {
  constructor() {
    injectSpotlightCommandPart()
    super()
  }
}
