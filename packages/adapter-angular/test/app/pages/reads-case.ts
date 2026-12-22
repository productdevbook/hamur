import { Component, computed, input } from "@angular/core"
import { DECLARATIONS, shown } from "../../../../../tests/utils/page-reads.ts"
import { Outlet, injectData } from "../../../src/index.ts"

@Component({
  imports: [Outlet],
  template: `<i>{{ text() }}</i
    ><hamur-outlet />
    @if (side()) {
      <hamur-outlet name="side" />
    }`,
})
export default class ReadsCase {
  readonly label = input("boundary")
  readonly side = input(false)
  private readonly calls = DECLARATIONS.map((reads) => injectData(reads))
  readonly text = computed(() => shown(this.label(), this.calls))
}
