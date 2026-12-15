import type { PageScript } from "hamur/app"
import { THEME_KEY } from "../lib/theme.ts"

export type Entry = PageScript

export default function toggle(): () => void {
  const onClick = (event: MouseEvent) => {
    if (!(event.target as Element).closest("[data-toggle]")) return
    localStorage.setItem(THEME_KEY, String(import.meta.env.BRAND))
  }
  document.addEventListener("click", onClick)
  return () => document.removeEventListener("click", onClick)
}
