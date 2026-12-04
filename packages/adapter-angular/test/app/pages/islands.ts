import { Component } from "@angular/core"
import { Island, ServerIsland } from "../../../src/index.ts"
import Tally from "../components/Tally.ts"

@Component({
  imports: [Island, ServerIsland],
  template: `<main>
    <h1>Islands</h1>
    <hamur-island [component]="tally" on="only" [fallback]="waiting" />
    <ng-template #waiting><p id="only-fallback">Only waiting</p></ng-template>
    <hamur-island [component]="tally" [props]="{ label: 'Slow', delay: 50 }" />
    <hamur-island [component]="tally" [props]="{ label: 'Fast' }" on="visible" persist="fast" />
    <hamur-server-island name="Cart" [props]="{ id: 2 }" [fallback]="cart" />
    <ng-template #cart><p id="cart-fallback">Cart loading</p></ng-template>
  </main>`,
})
export default class Islands {
  readonly tally = Tally
}
