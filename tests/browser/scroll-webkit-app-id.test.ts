import { testReload } from "./scroll-webkit.ts"

await testReload(
  "webkit: so is a reloaded page of an app with an appId, which gives the scroll restoration back to the browser",
  "docs",
)
