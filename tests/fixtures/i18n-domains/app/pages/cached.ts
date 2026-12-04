import { useI18n, useLocale } from "@hamur/i18n/html"

export default function Cached(): string {
  const { t } = useI18n()
  return "<main><h1>" + t("about.title") + "</h1><p>" + useLocale().code + "</p></main>"
}
