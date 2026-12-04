import { definePlugin } from "hamur/app"
import { addNote } from "#server"

export default definePlugin((app) => {
  app.hooks.hookOnce("app:mounted", () => {
    document.addEventListener("submit", (event) => {
      const form = (event.target as Element).closest<HTMLFormElement>("[data-note-form]")
      if (!form) return
      event.preventDefault()
      const error = document.querySelector<HTMLElement>("[data-note-error]")
      const input = form.elements.namedItem("text") as HTMLInputElement
      addNote({ text: input.value }).then(
        (note) => {
          const item = document.createElement("li")
          item.textContent = note.text
          document.querySelector("[data-notes]")?.prepend(item)
          input.value = ""
          if (error) error.hidden = true
        },
        (cause: unknown) => {
          if (!error) return
          error.textContent = cause instanceof Error ? cause.message : String(cause)
          error.hidden = false
        },
      )
    })
  })
})
