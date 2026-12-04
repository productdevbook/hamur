import type { FontProvider } from "../types.ts"
import { adobe } from "./adobe.ts"
import { bunny } from "./bunny.ts"
import { fontshare } from "./fontshare.ts"
import { fontsource } from "./fontsource.ts"
import { google } from "./google.ts"
import { googleicons } from "./googleicons.ts"

export const remoteProviders: Record<string, FontProvider> = {
  google,
  googleicons,
  bunny,
  fontshare,
  fontsource,
  adobe,
}
export { createNpmProvider } from "./npm.ts"
