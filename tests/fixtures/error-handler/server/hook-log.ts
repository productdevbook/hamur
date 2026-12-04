import { definePlugin } from "hamur/server"

export const hookMessages: string[] = []

export const hookLog = definePlugin((server) => {
  server.addLogSink({
    write(record) {
      if (record.fields?.phase === "hook")
        hookMessages.push(record.err instanceof Error ? record.err.message : String(record.err))
    },
  })
})
