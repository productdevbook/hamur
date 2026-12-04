import { useI18n } from "@hamur/i18n/solid"
import type { ErrorPageProps } from "hamur/app"

export default function ErrorPage(props: { error: ErrorPageProps }) {
  const { t } = useI18n()
  return (
    <main>
      <h1>{props.error.status === 404 ? t("error.notFound") : t("error.failed")}</h1>
      <p>{`Status: ${props.error.status}`}</p>
    </main>
  )
}
