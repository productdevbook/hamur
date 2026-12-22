import { createError, defineHandler, getQuery, sendRedirect, useDraftMode, useRuntimeConfig } from "hamur/server"

let renders = 0

export const countRender = defineHandler({
  method: "GET",
  handler(_input: void, { event }) {
    return { renders: ++renders, draft: useDraftMode(event).enabled }
  },
})

const digest = async (text: string) =>
  new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))

/** Compares the SHA-256 digests byte by byte without an early exit, so the time says nothing about the secret. */
async function sameSecret(given: unknown, expected: unknown): Promise<boolean> {
  if (typeof given !== "string" || typeof expected !== "string" || expected === "") return false
  const [a, b] = await Promise.all([digest(given), digest(expected)])
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!
  return diff === 0
}

export const draft = defineHandler({
  route: "/api/draft",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    const { secret, to } = getQuery(event)
    if (!(await sameSecret(secret, useRuntimeConfig(event).draftSecret))) throw createError({ status: 401 })
    useDraftMode(event).enable()
    return sendRedirect(event, typeof to === "string" && to.startsWith("/") ? to : "/")
  },
})
