import { useCookie, useState } from "@hamur/adapter-react"

export default function Settings() {
  const [count, setCount] = useState("clicks", 0)
  const [theme, setTheme] = useCookie("theme", { maxAge: 31536000 })
  return (
    <div>
      <button type="button" onClick={() => setCount((value) => value + 1)}>
        {count}
      </button>
      <button type="button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
        {theme ?? "system"}
      </button>
    </div>
  )
}
