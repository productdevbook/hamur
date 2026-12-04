import { useI18n } from "@hamur/i18n/html"
import type { ErrorPageProps } from "hamur/app"

export default function ErrorPage({ error }: { error: ErrorPageProps }): string {
  const { t } = useI18n()
  return (
    "<main><h1>" +
    (error.status === 404 ? t("error.notFound") : t("error.failed")) +
    "</h1><p>Status: " +
    error.status +
    "</p></main>"
  )
}
