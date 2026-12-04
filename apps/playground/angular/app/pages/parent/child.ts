import { Component } from "@angular/core"
import { injectData } from "@hamur/adapter-angular"

@Component({ template: `<p>Child data: {{ data().child }}</p>` })
export default class Child {
  readonly data = injectData<{ child: string }>()
}
