import { expect, test } from "bun:test"
import { checkComments, commentsOf } from "./comment-settings.ts"

const refused = (value: unknown) => {
  try {
    checkComments(value, ["posts", "news"])
  } catch (error) {
    const { status, message } = error as { status: number; message: string }
    return [status, message]
  }
  return undefined
}

test("the settings name collections of the site, each once, and say whether guests may comment", () => {
  expect(checkComments({ collections: ["posts", "news", "posts"], guests: false }, ["posts", "news"])).toEqual({
    collections: ["posts", "news"],
    guests: false,
  })
  expect(refused(null)).toEqual([422, "settings.comments must be { collections, guests } (got null)"])
  expect(refused({ collections: [], guests: true, all: true })).toEqual([422, 'settings.comments has no key "all"'])
  expect(refused({ collections: "posts", guests: true })).toEqual([
    422,
    'settings.comments.collections must be an array of names (got "posts")',
  ])
  expect(refused({ collections: ["posts", "gone"], guests: true })).toEqual([
    422,
    'settings.comments.collections: no collection "gone" with entries on this site',
  ])
  expect(refused({ collections: [] })).toEqual([422, "settings.comments.guests must be true or false (got undefined)"])
})

test("no collection takes comments without the settings, or with ones that another program wrote wrong", () => {
  const none = { collections: [], guests: false }
  for (const comments of [undefined, null, "posts", { guests: true }]) expect(commentsOf({ comments })).toEqual(none)
  expect(commentsOf({ comments: { collections: ["posts", 1], guests: "yes" } })).toEqual({
    collections: ["posts"],
    guests: false,
  })
})
