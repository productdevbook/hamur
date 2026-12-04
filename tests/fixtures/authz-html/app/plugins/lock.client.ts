import { can, definePlugin } from "hamur/app"
import { toggleLock } from "#server"

const show = () => {
  document.querySelector<HTMLElement>("#rename")!.hidden = !can("update", { type: "Document", id: "note" })
}

export default definePlugin((app) => {
  app.hooks.hookOnce("app:mounted", () => {
    show()
    document.querySelector("#lock")!.addEventListener("click", () => void toggleLock().then(show))
  })
})
