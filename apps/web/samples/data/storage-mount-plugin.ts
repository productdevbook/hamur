import { definePlugin, mountStorage, useStorage } from "hamur/server"
import { mapDriver } from "./storage-mount-driver.ts"

export default definePlugin(async () => {
  mountStorage("scratch", mapDriver({ label: "scratch" }))
  await useStorage("scratch").setItem("started", Date.now())
})
