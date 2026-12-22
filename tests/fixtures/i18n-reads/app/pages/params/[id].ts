import { useI18n } from "@hamur/i18n/html"
import { Link, useData, useRoute } from "@hamur/adapter-html"

/** What a page does with `useRoute().params` alone. */
export default function Params(): string {
  const { name, params } = useRoute()
  const { keys } = useData<{ keys: string[] }>()
  const { localePath, switchLocalePath } = useI18n()
  const link = (to: string, children: string) => Link({ to, locale: false, children })
  return `<main><h1>Params</h1><p>Keys: ${Object.keys(params).join(", ")}</p><p>Load: ${keys.join(", ")}</p>${[
    Link({ to: { name, params }, children: "Same page" }),
    link(localePath({ name: "tags-locale", params }), "Own optional locale"),
    link(localePath({ name: "about", query: params }), "As a query"),
    link(switchLocalePath("fr"), "Français"),
  ].join(" ")}</main>`
}
