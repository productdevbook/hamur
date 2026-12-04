import { Link, useFetch, useNavigation } from "@hamur/adapter-html"

export default function Slow(): string {
  const result = useFetch<{ v: string }>("/api/slowdata")
  const navigation = useNavigation()
  return `<main><h1>Slow</h1><p>Slow: ${result.data?.v ?? "loading"}</p><p>Navigation: ${navigation.state}</p>${Link({ to: "/about", children: "About" })}<div style="height: 1500px"></div><div id="s2">S2</div><div style="height: 3000px"></div></main>`
}
