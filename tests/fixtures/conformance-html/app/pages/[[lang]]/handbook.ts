import { Link, useRoute } from "@hamur/adapter-html"

export default function Handbook(): string {
  const route = useRoute()
  return `<main><h1>Handbook</h1><p>Language: ${String(route.params.lang ?? "none")}</p>${Link({ to: { name: "lang-handbook" }, children: "Handbook plain" })}${Link({ to: { name: "lang-handbook", params: { lang: "tr" } }, children: "Handbook tr" })}</main>`
}
