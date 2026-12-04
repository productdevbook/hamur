import { useCookie } from "hamur/app"
import type { CookieRef } from "hamur/app"

export function themeCookie(): CookieRef {
  const theme = useCookie("theme", { maxAge: 60 * 60 * 24 * 365, sameSite: "lax" })
  if (theme.get() === undefined) theme.set("dark")
  theme.subscribe((value) => console.log("theme is now", value))
  return theme
}
