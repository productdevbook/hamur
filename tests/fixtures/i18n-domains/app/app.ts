import { Link, Outlet } from "@hamur/adapter-html"
import { useI18n } from "@hamur/i18n/html"

export default function App(): string {
  const { switchLocalePath } = useI18n()
  const nav = [
    Link({ to: switchLocalePath("en"), children: "English" }),
    Link({ to: switchLocalePath("fr"), children: "Français" }),
  ].join("")
  return "<div><nav>" + nav + "</nav>" + Outlet() + "</div>"
}
