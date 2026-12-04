import { useI18n } from "@hamur/i18n/react"

const key = "msg.007"

export default function Dynamic() {
  const { t } = useI18n()
  return (
    <main>
      <h1>{t(key)}</h1>
    </main>
  )
}
