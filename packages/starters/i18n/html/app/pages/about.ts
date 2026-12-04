import { useHead } from "@hamur/adapter-html"
import { useI18n } from "@hamur/i18n/html"
import { escapeHtml } from "../../shared/html.ts"

export default function About(): string {
  const { t } = useI18n()
  useHead({ title: t("about.title") })
  return `<main>
  <h1>${escapeHtml(t("about.title"))}</h1>
  <p>${escapeHtml(t("about.text"))}</p>
</main>`
}
