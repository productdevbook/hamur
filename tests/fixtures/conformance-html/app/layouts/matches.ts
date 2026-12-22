import { useMatches, type HtmlProps } from "@hamur/adapter-html"

export default function MatchesLayout({ children }: HtmlProps): string {
  const matches = useMatches()
  const parent = matches.find((match) => match.name === "matches")?.data?.matches
  const child = matches.find((match) => match.name === "matches-child")?.data?.matchesChild
  const titles = [parent, child].flatMap((data) => data?.title ?? []).join("|")
  return `<div><header>Matches layout</header><p>Titles: ${titles}</p><p>Parent loads: ${parent?.loads ?? "none"}</p><p>Child data: ${JSON.stringify(child ?? null)}</p>${children}</div>`
}
