import { useI18n } from "@hamur/i18n/preact"
import { countRender } from "../count.ts"

export default function Home() {
  const { t, d } = useI18n()
  countRender()
  return (
    <main>
      <h1>{t("home.title")}</h1>
      <p>{`${t("date.label")}: ${d(Date.UTC(2026, 0, 2, 23, 30), { dateStyle: "medium", timeStyle: "short" })}`}</p>
      <p>{t.rich("home.bold", { name: "Ada" }, { b: (chunks) => <b>{chunks}</b> })}</p>
    </main>
  )
}
