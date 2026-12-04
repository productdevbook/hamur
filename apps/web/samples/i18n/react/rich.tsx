import { useI18n } from "@hamur/i18n/react"

export default function Welcome() {
  const { t, n } = useI18n()
  return (
    <p>
      {t.rich("home.bold", { name: "Ada" }, { b: (chunks) => <b>{chunks}</b> })}
      {n(0.256, { style: "percent" })}
    </p>
  )
}
