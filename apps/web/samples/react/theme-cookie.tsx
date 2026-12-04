import { useCookie } from "@hamur/adapter-react"

export default function ThemeSwitch() {
  const [theme, setTheme] = useCookie("theme", { maxAge: 60 * 60 * 24 * 365 })
  return (
    <button type="button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
      Theme: {theme ?? "light"}
    </button>
  )
}
