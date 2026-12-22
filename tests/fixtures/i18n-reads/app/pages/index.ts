import { useI18n } from "@hamur/i18n/html"
import { Link } from "@hamur/adapter-html"

export default function Home(): string {
  const { t } = useI18n()
  return `<main><h1>${t("home.title")}</h1>${Link({ to: "/posts/one", children: "One" })}</main>`
}
