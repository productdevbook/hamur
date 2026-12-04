import { useCookie, useRuntimeConfig } from "../index.ts"

export default function CookieConfig() {
  const [theme] = useCookie("theme", { decode: String })
  const config = useRuntimeConfig().public as { theme: { dark: boolean } }
  return (
    <p>
      {theme()} {String(config.theme.dark)}
    </p>
  )
}
