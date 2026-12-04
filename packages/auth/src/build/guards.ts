import { addTemplate, type HamurContext } from "hamur/kit"
import type { ResolvedAuthOptions } from "../types.ts"

/** The redirect targets `requireUser` and the `auth` and `guest` route middleware (`@hamur/auth/route-middleware`) read. */
export function setupGuards(options: ResolvedAuthOptions, hamur: HamurContext): void {
  const { baseURL } = hamur.options.app
  addTemplate({
    filename: "auth/guards",
    getContents: () =>
      `export const redirect = ${JSON.stringify(options.redirect)};\nexport const baseURL = ${JSON.stringify(baseURL)};\n`,
  })
}
