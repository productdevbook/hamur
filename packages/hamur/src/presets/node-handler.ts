import { readBodyStream } from "../server/body.ts"
import { eventInternals } from "../server/event.ts"
import { registerNodeBridge } from "../server/node-handler.ts"

// The bridge has no import of its own from the server: a module the two shared would be one more file to load at each start.
registerNodeBridge(async (event, handler) => {
  const { runNodeHandler } = await import("./node-bridge.ts")
  return runNodeHandler(event, handler, {
    address: eventInternals(event).address,
    body: () => readBodyStream(event),
  })
})
