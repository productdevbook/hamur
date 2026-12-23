import { createError, redirect } from "hamur/app"
import { defineHandler, deleteCookie, getCookie, setCookie, setResponseStatus, std } from "hamur/server"
import { calls } from "../utils/k.ts"
import { signedIn } from "../utils/session.ts"
import { k78RedirectUser, k78RequireUser } from "./guards.ts"

export const k77Read = defineHandler({
  method: "GET",
  handler(input: { from: string }, { event }) {
    calls.k77Reads++
    if (getCookie(event, "from_fn") !== "1") setCookie(event, "from_fn", "1", { path: "/" })
    event.response.headers.set("x-from-fn", "yes")
    setResponseStatus(event, 203)
    return `read by ${input.from}`
  },
})

export const k77Missing = defineHandler({
  method: "GET",
  handler(): string {
    throw createError({ status: 404, message: "K77 nothing here" })
  },
})

export const k77Away = defineHandler({
  method: "GET",
  handler(): string {
    throw redirect("/about")
  },
})

export const k77Chained = defineHandler({
  method: "GET",
  handler: async () => `${await k77Read({ from: "k77" })} then child`,
})

export const k77Aborted = defineHandler({
  method: "GET",
  input: std.object({ wait: std.optional(std.string()) }),
  async handler({ wait }, { signal }) {
    if (!wait) return false
    calls.k77Marks.push("started")
    await new Promise<void>((done) => {
      const timer = setTimeout(done, 3000)
      signal.addEventListener("abort", () => (clearTimeout(timer), done()), { once: true })
      if (signal.aborted) done()
    })
    calls.k77Marks.push(signal.aborted ? "aborted" : "ran out")
    return signal.aborted
  },
})

export const k78Session = defineHandler({ method: "GET", handler: (_input: void, { event }) => signedIn(event) })

export const k78Whoami = defineHandler({ method: "GET", middleware: [k78RequireUser], handler: () => "ada" })

export const k78Go = defineHandler({ method: "GET", middleware: [k78RedirectUser], handler: () => "ada" })

export const k78Row = defineHandler({
  method: "GET",
  middleware: [k78RequireUser],
  handler(_input: { chain: string }) {
    calls.k78Rows++
    return { row: "k78-secret-row" }
  },
})

export const k78SignIn = defineHandler({
  handler(_input: unknown, { event }) {
    setCookie(event, "k78", "ok", { path: "/" })
    return "signed in"
  },
})

export const k78SignOut = defineHandler({
  handler(_input: unknown, { event }) {
    deleteCookie(event, "k78", { path: "/" })
    return "signed out"
  },
})
