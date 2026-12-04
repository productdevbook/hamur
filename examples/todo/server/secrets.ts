import { definePlugin } from "hamur/server"
import { secrets } from "./utils/todos.ts"

export const pluginSecrets = definePlugin(() => {
  if (import.meta.dev) return
  const { session, csrf } = secrets()
  if (session.length < 32 || csrf.length < 32 || session === csrf) {
    throw new Error(
      "Set TODO_SESSION_SECRET and TODO_CSRF_SECRET to two different values of at least 32 characters, e.g. openssl rand -base64 32",
    )
  }
})
