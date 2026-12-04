import { definePlugin } from "hamur/app"
import { useSnapshot } from "@hamur/adapter-html"

const note = () => document.querySelector<HTMLTextAreaElement>('[name="snapshot-note"]')

export default definePlugin((app) => {
  app.hooks.hookOnce("app:mounted", () => {
    useSnapshot<string | null>("note", {
      capture: () => note()?.value ?? null,
      restore: (value) => {
        const element = note()
        if (element && value !== null) element.value = value
      },
    })
  })
})
