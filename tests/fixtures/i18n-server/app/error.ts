import { useHead } from "@hamur/adapter-html"
import { useI18n, useLocale } from "@hamur/i18n/html"
import type { ErrorPageProps } from "hamur/app"

export default function ErrorPage({ error }: { error: ErrorPageProps }): string {
  const { language, dir } = useLocale()
  const { t } = useI18n()
  useHead({ htmlAttrs: { lang: language, dir } })
  return `<main><h1>${error.status === 404 ? t("error.notFound") : t("error.failed")}</h1></main>`
}
