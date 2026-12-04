import { Component } from "@angular/core"
import { injectFetch } from "@hamur/adapter-angular"

@Component({
  selector: "lazy-data",
  template: `<p>lazy-data: {{ data.value()?.big ?? "none" }}</p>`,
})
export class LazyData {
  readonly data = injectFetch<{ big: string }>("/api/big")
}
