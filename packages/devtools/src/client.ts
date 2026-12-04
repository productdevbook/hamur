/// <reference path="./env.d.ts" />
import { definePlugin } from "hamur/app"
import { apps } from "#hamur/devtools/apps"
import { baseURL, placement, shortcut } from "#hamur/devtools/config"
import { mountToolbar } from "./toolbar/element.ts"

/** The client app plugin the module adds in `hamur dev`; an app never imports it. */
export default definePlugin((app) => {
  app.hooks.hookOnce("app:mounted", () => mountToolbar({ baseURL, shortcut, placement, apps }))
})
