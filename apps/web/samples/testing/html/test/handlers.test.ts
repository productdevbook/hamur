import { callHandler, mockEvent } from "hamur/test"
import { expect, test } from "bun:test"
import { addNote, getGreet, getNote, listNotes } from "../server/index.ts"

test("a handler greets the name in the query", async () => {
  const response = await callHandler(getGreet, mockEvent("/api/greet?name=Ada"))
  expect(response.status).toBe(200)
  expect(await response.json()).toMatchObject({ hello: "Ada" })
})

test("a note added by one call is read by the next", async () => {
  const added = await callHandler(addNote, mockEvent("/api/notes", { body: { text: "buy milk" } }))
  const { id } = (await added.json()) as { id: string }
  const note = await callHandler(getNote, mockEvent(`/api/notes/${id}`, { params: { id } }))
  expect(await note.json()).toEqual({ text: "buy milk" })
  const listed = await callHandler(listNotes, mockEvent("/api/notes"))
  expect(await listed.json()).toEqual({ count: 1 })
})

test("a body without text answers 400 and an unknown note 404", async () => {
  expect((await callHandler(addNote, mockEvent("/api/notes", { body: {} }))).status).toBe(400)
  expect((await callHandler(getNote, mockEvent("/api/notes/none", { params: { id: "none" } }))).status).toBe(404)
})
