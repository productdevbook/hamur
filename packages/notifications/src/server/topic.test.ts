import { expect, test } from "bun:test"
import { notificationTopic } from "./topic.ts"

test("two recipients never share a topic, whatever their type and id hold", () => {
  const parts = ["a", "b", ":", "%", "%3A", "%253A", "a:b", "b:a", "a%3Ab", "a::b", "a:", ":b", "é", "\0", " "]
  const topics = parts.flatMap((type) => parts.map((id) => notificationTopic({ type, id })))
  expect(new Set(topics).size).toBe(parts.length ** 2)
  expect(notificationTopic({ type: "User", id: "a:b" })).toBe("hamur:notifications:User:a:b")
  expect(notificationTopic({ type: "Shop::User", id: "7" })).toBe("hamur:notifications:Shop%3A%3AUser:7")
})

test("a recipient without a type and an id throws HAMUR_E6823, and one whose topic could not be carried HAMUR_E6824", () => {
  for (const to of [
    { type: "User", id: "" },
    { type: "", id: "7" },
    { type: "User", id: undefined as unknown as string },
  ])
    expect(() => notificationTopic(to)).toThrow("HAMUR_E6823")
  for (const to of [
    { type: "User", id: "\ud800" },
    { type: "\ud800", id: "7" },
    { type: "User", id: "7".repeat(232) },
  ])
    expect(() => notificationTopic(to)).toThrow("HAMUR_E6824")
  expect(notificationTopic({ type: "User", id: "7".repeat(231) })).toHaveLength(256)
})
