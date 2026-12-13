import { Island } from "@hamur/adapter-react"
import { useI18n } from "@hamur/i18n/react"
import type { PageMeta } from "hamur/app"
import Greeting from "../islands/Greeting.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Shop() {
  const { t } = useI18n()
  return (
    <main>
      <nav data-hamur-swap="">
        <a href="/fr">Swap to French</a>
      </nav>
      <h1>{t("page.title")}</h1>
      <p>{t("page.intro")}</p>
      <Island component={Greeting} />
    </main>
  )
}
