import { useI18n } from "@hamur/i18n/html"

export default function Blog(): string {
  return `<h1>${useI18n().t("blog.title")}</h1>`
}
