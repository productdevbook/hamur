import type { SocketBinding } from "../server/websocket.ts"
import type { PlatformSteps } from "../runtime/handler/platform-steps.ts"
import { bunServe } from "./bun-sockets.ts"
import { eventStreamTimeout, type AppHandler } from "./bun.ts"
import { firstAddress, vercelHandler, type VercelEntryOptions } from "./vercel.ts"

export interface VercelBunEntryOptions extends VercelEntryOptions {
  maxBodySize: number
  maxRequestBodySize?: number
}

export const platformSteps = (): PlatformSteps => ({ finish: [eventStreamTimeout] })

/** The entry of `vercel.runtime: "bun"`; Vercel detects the function from the one `Bun.serve()` call this module makes at load, so `port` and `hostname` are left to the platform. */
export default function serve(handler: AppHandler, options: VercelBunEntryOptions) {
  const withContext = vercelHandler(handler, options)
  const app: AppHandler = {
    ...withContext,
    fetch: (request, platform) =>
      withContext.fetch(request, {
        ...platform,
        native: request,
        address: firstAddress(request.headers.get("x-real-ip")) ?? platform?.address,
      }),
  }
  return Bun.serve({
    ...(options.maxRequestBodySize !== undefined ? { maxRequestBodySize: options.maxRequestBodySize } : {}),
    ...bunServe(app, { maxPayloadLength: options.maxBodySize }),
    development: false,
  } as Bun.Serve.Options<SocketBinding>)
}
