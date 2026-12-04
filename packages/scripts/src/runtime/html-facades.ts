import { definePlugin } from "hamur/app"

/** The html client enhancer. A page the server rendered did not run in the browser, so each facade in the document is bound once it is mounted, and again after each navigation; the code loads only when a facade is there. */
export default definePlugin((app) => {
  let generation = 0
  let stop = () => {}
  const bind = async () => {
    const mine = ++generation
    if (!document.querySelector("[data-hamur-facade-source]")) return
    const { bindFacades } = await import("./facades.ts")
    if (mine === generation) stop = bindFacades(app)
  }
  const end = () => {
    generation++
    stop()
    stop = () => {}
  }
  app.hooks.hookOnce("app:mounted", bind)
  app.hooks.hook("page:rendered", bind)
  app.hooks.hook("page:start", end)
})
