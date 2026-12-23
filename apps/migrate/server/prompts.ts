import { createError } from "hamur/app"
import { defineHandler } from "hamur/server"
import { readAppChoice, readUiChoice } from "../data/choices.ts"
import { FRAMEWORKS, UI_LIBRARIES } from "../data/frameworks.ts"
import { appPrompt, uiPrompt } from "../data/prompt.ts"

function promptOf(file: string, query: Record<string, string>): string | undefined {
  const framework = FRAMEWORKS.find(({ id }) => file === `${id}.txt`)
  if (framework) return appPrompt(readAppChoice(query, framework.id))
  const library = UI_LIBRARIES.find(({ id }) => file === `${id}.txt`)
  return library && uiPrompt(readUiChoice(query, library.id))
}

/** A prompt as plain text, with the choices of the query: an agent can read its address and follow it. */
export const getPrompt = defineHandler({
  route: "/prompts/:file",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    const url = new URL(event.request.url)
    const text = promptOf(url.pathname.split("/").at(-1)!, Object.fromEntries(url.searchParams))
    if (text === undefined) throw createError({ status: 404, message: "No such prompt" })
    return new Response(`${text}\n`, {
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=300" },
    })
  },
})
