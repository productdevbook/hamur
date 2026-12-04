import { Component, computed } from "@angular/core"
import { Form, injectAction } from "@hamur/adapter-angular"
import { k76Save } from "#server"

@Component({
  imports: [Form],
  template: `<main>
    <h1>K76</h1>
    <p>Failure: {{ failure() }}</p>
    <p>Result: {{ save.state() ?? "none" }}</p>
    <form [hamurForm]="k76Save">
      <input name="name" value="" />
      <button>Save</button>
    </form>
  </main>`,
})
export default class K76 {
  readonly k76Save = k76Save
  readonly save = injectAction(k76Save)
  readonly failure = computed(() => {
    const failure = this.save.failure()
    return failure ? `${failure.status} ${(failure.data as { error: string }).error}` : "none"
  })
}
