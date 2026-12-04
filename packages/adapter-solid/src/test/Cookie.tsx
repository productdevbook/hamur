import { useCookie } from "../index.ts"

export default function Cookie() {
  const [prefs] = useCookie<{ theme: string }>("prefs")
  const [missing] = useCookie("missing", { default: () => ({ n: 0 }) })
  return (
    <p>
      {prefs()?.theme} {missing().n}
    </p>
  )
}
