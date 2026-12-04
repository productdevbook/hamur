import { Component } from "@angular/core"
import { ServerIsland } from "@hamur/adapter-angular"

@Component({
  imports: [ServerIsland],
  template: `<article>
    <h1>K70 server island</h1>
    <hamur-server-island name="User" [props]="{ id: 1 }" [fallback]="loading" />
    <ng-template #loading><p id="k70-user-fallback">K70 user loading</p></ng-template>
  </article>`,
})
export default class K70ServerIsland {}
