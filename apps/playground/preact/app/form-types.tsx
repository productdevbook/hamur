import { Form, useAction } from "@hamur/adapter-preact"
import { addNote } from "#server"

export const bound = <Form action={addNote} />
// @ts-expect-error a number is not an action
export const named = <Form action={42} />

export function runInput(): void {
  const add = useAction(addNote)
  void add.run({ text: "one" })
  // @ts-expect-error text is a string
  void add.run({ text: 1 })
}
