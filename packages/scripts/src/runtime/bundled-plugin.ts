/// <reference path="../env.d.ts" />
import { definePlugin } from "hamur/app"
import bundled from "#hamur/scripts/bundled"
import { setBundled } from "./registry.ts"

/** Hands the app the first-party copies the build made, before any script is resolved, on the server and in the browser. */
export default definePlugin((app) => {
  setBundled(app, bundled)
})
