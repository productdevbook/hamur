import { useData, useMatches, useRouteData } from "../index.ts"

export default function MatchesCase() {
  const matches = useMatches()
  const other = useRouteData("other" as never)
  const nope = useRouteData("nope" as never)
  const child = useRouteData("child" as never)
  const own = useData()
  const titles = () =>
    matches()
      .map((entry) => entry.data?.title)
      .join(",")
  const params = () =>
    matches()
      .map((entry) =>
        Object.entries(entry.params)
          .map(([name, value]) => `${name}=${value}`)
          .join("&"),
      )
      .join(";")
  return (
    <p>{`${titles()}|${String(other())}|${String(nope())}|${(child() as unknown as { title: string }).title}|${JSON.stringify(own())}|${params()}`}</p>
  )
}
