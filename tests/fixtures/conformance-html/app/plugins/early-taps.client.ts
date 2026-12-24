import { definePlugin } from "hamur/app"

export default definePlugin((app) => {
  app.hooks.hookOnce("app:mounted", () => {
    if (!document.getElementById("early-taps")) return
    const get = (id: string) => document.getElementById(id) as HTMLInputElement
    const state = {
      count: 0,
      presses: 0,
      checked: false,
      changes: 0,
      text: "",
      added: "-",
      pick: "a",
      sent: "-",
      sends: 0,
    }
    const on = (id: string, type: string, run: (event: Event) => void) =>
      get(id).addEventListener(type, (event) => {
        run(event)
        get("out").textContent =
          `count: ${state.count}, presses: ${state.presses}, checked: ${state.checked}/${state.changes}, text: ${state.text}, added: ${state.added}, pick: ${state.pick}, sent: ${state.sent}/${state.sends}`
      })
    on("count", "click", () => state.count++)
    on("press", "pointerdown", () => state.presses++)
    on("check", "change", () => {
      state.checked = get("check").checked
      state.changes++
    })
    on("text", "input", () => (state.text = get("text").value))
    on("add", "click", () => (state.added = state.text || "nothing"))
    on("pick", "change", () => (state.pick = get("pick").value))
    on("send", "submit", (event) => {
      event.preventDefault()
      state.sent = get("q").value
      state.sends++
    })
  })
})
