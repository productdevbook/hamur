import { Component } from "@angular/core"
import { ServerIsland } from "@hamur/adapter-angular"

@Component({
  imports: [ServerIsland],
  template: `<main>
    <h1>Server island</h1>
    <hamur-server-island name="Cart" [fallback]="loading" />
    <ng-template #loading><p>Loading your cart</p></ng-template>
  </main>`,
})
export default class ServerIslandPage {}
