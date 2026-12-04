import { definePlugin } from "hamur/app"

export default definePlugin((app) => {
  app.hooks.hook("app:update", ({ buildId, time }) => {
    console.log(`build ${buildId} (${new Date(time).toISOString()}) is live; the next navigation loads it`)
  })
  app.hooks.hook("app:chunkError", ({ stage, url, reload }) => {
    if (!reload) console.warn(`a ${stage} chunk failed on ${url}; reload when it suits the user`)
  })
})
