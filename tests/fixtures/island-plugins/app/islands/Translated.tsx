import { useI18n } from "@hamur/i18n/react"
import { useState } from "react"

export default function Translated() {
  const { t } = useI18n()
  const [count, setCount] = useState(0)
  return (
    <section>
      <p id="greeting">{t("island.greeting")}</p>
      <button type="button" id="count" onClick={() => setCount(count + 1)}>
        {`count ${count}`}
      </button>
    </section>
  )
}
