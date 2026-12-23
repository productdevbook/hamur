/// <reference path="../env.d.ts" />
import { accessToken, server, webhookSecret } from "#hamur/polar/config"
import { definePlugin, useLogger } from "hamur/server"
import type { SecretKey } from "../options.ts"
import { secretValue } from "./secrets.ts"

/** Says at the start of a built server which variable is not set, before the first buyer finds out. */
export const checkSecrets = definePlugin(() => {
  if (import.meta.dev || import.meta.prerender || server === "fake") return
  for (const [key, ref] of Object.entries({ accessToken, webhookSecret })) {
    try {
      if (ref) secretValue(key as SecretKey, ref)
    } catch (error) {
      useLogger()
        .child({ name: "polar" })
        .error((error as Error).message)
    }
  }
})
