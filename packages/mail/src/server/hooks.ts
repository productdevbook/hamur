import type { Hooks } from "hamur/kit"
import type { ServerHooks } from "hamur/server"

let current: Hooks<ServerHooks> | undefined

/** The door's plugin hands over the server's hooks at start, before any request. */
export function setServerHooks(hooks: Hooks<ServerHooks>): void {
  current = hooks
}

export function serverHooks(): Hooks<ServerHooks> | undefined {
  return current
}
