import { useHead } from "@hamur/adapter-react"
import { useI18n, useLocale } from "@hamur/i18n/react"
import type { ErrorPageProps } from "hamur/app"

export default function ErrorPage({ error }: { error: ErrorPageProps }) {
  const { t } = useI18n()
  const { language, dir } = useLocale()
  useHead({ htmlAttrs: { lang: language, dir } })
  return (
    <main>
      <h1>{error.status === 404 ? t("error.notFound") : t("error.failed")}</h1>
    </main>
  )
}
