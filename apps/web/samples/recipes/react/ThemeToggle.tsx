import { useHead } from "@hamur/adapter-react"
import themeToggle from "./theme-toggle.ts?script"

// Written into the document as source text, so it cannot use anything outside itself.
function storedTheme() {
  let theme: string | null = null
  try {
    theme = localStorage.getItem("theme")
  } catch {}
  if (theme !== "light" && theme !== "dark")
    theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
  document.documentElement.dataset.theme = theme
}

export default function ThemeToggle() {
  useHead({ script: [{ innerHTML: storedTheme }, themeToggle] })
  return (
    <button type="button" data-theme-toggle>
      Dark mode
    </button>
  )
}
