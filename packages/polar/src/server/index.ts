/// <reference path="../env.d.ts" />
import { accessToken, server } from "#hamur/polar/config"
import { requestPolar, type PolarMethod, type PolarRequestOptions } from "./request.ts"

export { PolarRefusedError } from "./request.ts"

/** The parsed answer of Polar's API to `method path`, for all that this module leaves out. */
export function polarRequest(method: PolarMethod, path: string, options?: PolarRequestOptions): Promise<unknown> {
  return requestPolar({ server, accessToken }, method, path, options)
}
