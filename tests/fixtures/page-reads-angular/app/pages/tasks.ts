import { Component } from "@angular/core"
import { Form, injectData, read } from "@hamur/adapter-angular"
import { addTask, listTasks } from "#server"

export const meta = { layout: false }

export const reads = { tasks: read(listTasks, { list: "all" }) }

@Component({
  imports: [Form],
  template: `<main>
    <h1>Tasks</h1>
    <p>List: {{ data().tasks.join(", ") }}</p>
    <form [hamurForm]="addTask">
      <input type="hidden" name="text" value="added" />
      <button>Save</button>
    </form>
  </main>`,
})
export default class Tasks {
  readonly data = injectData(reads)
  readonly addTask = addTask
}
