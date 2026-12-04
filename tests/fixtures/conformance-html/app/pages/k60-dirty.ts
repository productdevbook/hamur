import { Link, useBlocker } from "@hamur/adapter-html"

const dirty = () => (globalThis.document?.querySelector<HTMLTextAreaElement>('[name="k60-note"]')?.value ?? "") !== ""

export default function K60Dirty(): string {
  const blocker = useBlocker(dirty)
  if (typeof window !== "undefined") {
    ;(window as { __k60?: typeof blocker }).__k60 = blocker
    blocker.subscribe(() => {
      const dialog = document.querySelector("[data-k60-dialog]")
      if (dialog) {
        dialog.innerHTML =
          blocker.state === "blocked"
            ? `<p>Unsaved changes. Leave for ${blocker.location?.path}?</p><button type="button" data-k60="stay">Stay</button><button type="button" data-k60="leave">Leave</button>`
            : ""
      }
    })
  }
  return `<main><h1>K60 dirty</h1><form><textarea name="k60-note"></textarea></form><p>${Link({ to: "/about", children: "K60 dirty leave" })}</p><div role="dialog" data-k60-dialog></div></main>`
}
