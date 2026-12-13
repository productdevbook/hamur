import { useApp } from "@hamur/adapter-react"
import { useI18n, useLocale } from "@hamur/i18n/react"
import { useState } from "react"

export default function Greeting() {
  const { t } = useI18n()
  const { code } = useLocale()
  const app = useApp() as unknown as { i18n: { setLocale(code: string): Promise<void> } }
  const [count, setCount] = useState(0)
  return (
    <section>
      <p id="greeting">{t("island.greeting")}</p>
      <button type="button" id="count" onClick={() => setCount(count + 1)}>
        {t("island.clicks", { count })}
      </button>
      <button type="button" id="switch" onClick={() => void app.i18n.setLocale(code === "en" ? "fr" : "en")}>
        {t("island.switch")}
      </button>
    </section>
  )
}
