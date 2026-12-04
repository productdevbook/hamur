import { Link } from "@hamur/adapter-preact"
import { useI18n } from "@hamur/i18n/react"

export default function I18n() {
  const { t, d, switchLocalePath } = useI18n()
  return (
    <main>
      <h1>{t("title")}</h1>
      <p>{t("hello", { name: "Ada" })}</p>
      <p>{t("items", { count: 3 })}</p>
      <p>{`${t("date")}: ${d(Date.UTC(2026, 0, 2, 23, 30), { dateStyle: "medium" })}`}</p>
      <nav>
        <Link to={switchLocalePath("en")}>English</Link> <Link to={switchLocalePath("fr")}>Français</Link>
      </nav>
    </main>
  )
}
