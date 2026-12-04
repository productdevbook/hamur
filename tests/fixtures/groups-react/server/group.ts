import { defineHandler, getCookie, setCookie } from "hamur/server"

const calls = { group: 0, admin: 0 }

export const groupSession = defineHandler({
  method: "GET",
  handler: (_input: void, { event }) => getCookie(event, "grp") === "ok",
})

export const signIn = defineHandler({
  handler(_input: unknown, { event }) {
    setCookie(event, "grp", "ok", { path: "/" })
    return "signed in"
  },
})

export const loadGroup = defineHandler({
  method: "GET",
  handler() {
    return { loads: ++calls.group }
  },
})

export const loadAdmin = defineHandler({
  method: "GET",
  handler() {
    return { loads: ++calls.admin }
  },
})

export const getApiCalls = defineHandler({
  route: "/api/calls",
  method: "GET",
  raw: true,
  handler() {
    return calls
  },
})
