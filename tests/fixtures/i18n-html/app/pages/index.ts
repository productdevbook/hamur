import { useI18n } from "@hamur/i18n/html"
import { countRender } from "../count.ts"

export default function Home(): string {
  const { t, d } = useI18n()
  countRender()
  const bold = t.rich("home.bold", { name: "Ada" }, { b: (chunks) => "<b>" + chunks + "</b>" })
  return `<main><h1>${t("home.title")}</h1><p>${t("date.label")}: ${d(Date.UTC(2026, 0, 2, 23, 30), { dateStyle: "medium", timeStyle: "short" })}</p><p>${bold}</p></main>`
}
