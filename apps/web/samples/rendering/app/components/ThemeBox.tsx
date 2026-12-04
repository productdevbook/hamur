import { onPrehydrate } from "@hamur/adapter-react"

export default function ThemeBox() {
  const mark = onPrehydrate((element) => {
    element.classList.add(localStorage.getItem("theme") === "dark" ? "dark" : "light")
  })
  return <div data-hamur-p={mark}>Themed content</div>
}
