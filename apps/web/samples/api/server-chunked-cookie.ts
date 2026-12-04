import { defineHandler, deleteChunkedCookie, getChunkedCookie, setChunkedCookie } from "hamur/server"

export const save = defineHandler({
  route: "/api/draft",
  method: "POST",
  raw: true,
  handler(_, { event }) {
    setChunkedCookie(event, "draft", JSON.stringify({ title: "x".repeat(5000) }), {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
    })
    return { ok: true }
  },
})

export const read = defineHandler({
  route: "/api/draft",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    return { draft: getChunkedCookie(event, "draft") ?? null }
  },
})

export const discard = defineHandler({
  route: "/api/draft",
  method: "DELETE",
  raw: true,
  handler(_, { event }) {
    deleteChunkedCookie(event, "draft")
    return { ok: true }
  },
})
