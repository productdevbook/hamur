import { useAsyncData, useRoute, useSeoMeta } from "@hamur/adapter-html"
import { ContentRenderer } from "@hamur/content/html"
import { useI18n, useLocale } from "@hamur/i18n/html"
import { createError } from "hamur/app"
import { localizedCollection, type LocalizedPage } from "../../shared/localized-collection.ts"

export default function Page(): string {
  const { code } = useLocale()
  const { t } = useI18n()
  const { path } = useRoute()
  const { data, error, status } = useAsyncData<LocalizedPage | null>(
    `docs:${code}:${path}`,
    async () => (await localizedCollection("docs", code).page(path)) ?? null,
  )
  if (error) throw error
  if (status !== "success") return ""
  if (!data) throw createError({ status: 404, message: `Page not found: ${path}` })
  useSeoMeta({ title: data.entry.title, description: data.entry.description })
  const notice = data.locale === code ? "" : `<p class="fallback" lang="${code}">${t("fallback")}</p>`
  return `<main>${notice}<div lang="${data.locale}">${ContentRenderer({ value: data.entry })}</div></main>`
}
