import { useI18n } from "@hamur/i18n/html"
import { Link } from "@hamur/adapter-html"

/** The page in each locale; each link sends what the page asks for at a hover. */
export function LocaleLinks(): string {
  const { switchLocalePath } = useI18n()
  return `${Link({ to: switchLocalePath("en"), locale: false, children: "English" })} ${Link({ to: switchLocalePath("fr"), locale: false, children: "Français" })}`
}
