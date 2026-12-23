import { Form, read, useData } from "@hamur/adapter-html"
import { addTask, listTasks } from "#server"

export const meta = { layout: false }

export const reads = { tasks: read(listTasks, { list: "all" }) }

export default function Tasks(): string {
  return `<main><h1>Tasks</h1><p>List: ${useData(reads).tasks.join(", ")}</p>${Form({ action: addTask }, '<input type="hidden" name="text" value="added"><button>Save</button>')}</main>`
}
