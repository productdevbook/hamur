import { useI18n } from "@hamur/i18n/html"

export default function About(): string {
  const { t, localePath } = useI18n()
  return "<main><h1>" + t("about.title") + '</h1><a id="home" href="' + localePath("/") + '">home</a></main>'
}
