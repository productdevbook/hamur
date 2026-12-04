import { definePlugin } from "hamur/server"

export const events = definePlugin((server) => {
  server.hooks.hook("cloudflare:scheduled", ({ controller }) => {
    server.log.info("cron fired", { cron: controller.cron, at: controller.scheduledTime })
  })

  server.hooks.hook("cloudflare:queue", ({ batch }) => {
    if (batch.queue !== "emails") return
    for (const message of batch.messages) {
      server.log.info("email job", { id: message.id, attempts: message.attempts })
      message.ack()
    }
  })

  server.hooks.hook("cloudflare:email", async ({ message }) => {
    if (message.to === "support@example.com") await message.forward("team@example.net")
    else message.setReject("No such mailbox")
  })
})
