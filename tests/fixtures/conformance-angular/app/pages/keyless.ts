import { Component } from "@angular/core"
import { Form, injectAction } from "@hamur/adapter-angular"
import { pickKeyless } from "#server"

@Component({
  imports: [Form],
  template: `<main>
    <h1>Keyless</h1>
    <form [hamurForm]="pickKeyless" instance="first">
      <input type="hidden" name="which" value="first" />
      <button>Keyless first</button>
    </form>
    <p>First result: {{ first.state()?.which ?? "none" }}</p>
    <form [hamurForm]="pickKeyless" instance="second">
      <input type="hidden" name="which" value="second" />
      <button>Keyless second</button>
    </form>
    <p>Second result: {{ second.state()?.which ?? "none" }}</p>
  </main>`,
})
export default class Keyless {
  readonly pickKeyless = pickKeyless
  readonly first = injectAction(pickKeyless, { instance: "first" })
  readonly second = injectAction(pickKeyless, { instance: "second" })
}
