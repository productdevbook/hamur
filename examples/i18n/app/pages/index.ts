import { useHead } from "@hamur/adapter-html"
import { useI18n } from "@hamur/i18n/html"

export default function Home(): string {
  const { t } = useI18n()
  useHead({ title: t("home.title") })
  return `<main>
  <h1>${t("home.title")}</h1>
  <p>${t("home.intro")}</p>
  <p class="note">${t("home.note")}</p>
</main>`
}
