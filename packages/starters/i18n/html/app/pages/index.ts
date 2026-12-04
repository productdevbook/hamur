import { useHead } from "@hamur/adapter-html"
import { useI18n } from "@hamur/i18n/html"
import { escapeHtml } from "../../shared/html.ts"

export default function Home(): string {
  const { t, d } = useI18n()
  useHead({ title: t("home.title") })
  return `<main>
  <h1>${escapeHtml(t("home.title"))}</h1>
  <p>${escapeHtml(t("home.hello", { name: "{{name}}" }))}</p>
  <p>${escapeHtml(t("home.visits", { count: 3 }))}</p>
  <p>${escapeHtml(d(Date.UTC(2026, 0, 2), { dateStyle: "long" }))}</p>
</main>`
}
