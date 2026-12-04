import { definePlugin } from "hamur/server"

export default definePlugin((server) => {
  server.addSpanExporter({
    async export(spans, resource) {
      for (const span of spans) console.log(resource["service.name"], span.name, span.endTime - span.startTime)
    },
  })
})
