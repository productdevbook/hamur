import { useMatches } from "../index.ts"

export default function MatchesCase() {
  const matches = useMatches()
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
  return <p>{`${titles()}|${params()}`}</p>
}
