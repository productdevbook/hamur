import { defineHandler, enqueue, runTask } from "hamur/server"

export const cleanNow = defineHandler({
  route: "/api/admin/clean",
  method: "POST",
  async handler() {
    const { checked } = (await runTask("reports:clean", { days: 30 })) as { checked: number }
    await enqueue("reports:clean", { days: 7 }, { delay: 3600 })
    return { checked }
  },
})
