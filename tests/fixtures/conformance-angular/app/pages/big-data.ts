import { Component } from "@angular/core"
import { injectData } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>Big data</h1>
    <p>Big: {{ data().text.length }} {{ data().text.slice(-3) }}</p>
  </main>`,
})
export default class BigData {
  readonly data = injectData<{ text: string }>()
}
