import { For } from "solid-js"
import { Link, Outlet } from "@hamur/adapter-solid"
import { useI18n } from "@hamur/i18n/solid"

export default function App() {
  const { locale, switchLocalePath, t } = useI18n()
  return (
    <div>
      <h1>{t("home.title")}</h1>
      <nav>
        <For each={locale().locales}>{(item) => <Link to={switchLocalePath(item.code)}>{item.name}</Link>}</For>
      </nav>
      <Outlet />
    </div>
  )
}
