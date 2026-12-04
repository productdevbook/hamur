import { useI18n } from "@hamur/i18n/react"

export default function Cart() {
  const { t, n, d } = useI18n()
  return (
    <main>
      <h1>{t("home.hello", { name: "Ada" })}</h1>
      <p>{t("cart.items", { count: 3 })}</p>
      <p>{n(1234.5, { style: "currency", currency: "EUR" })}</p>
      <p>{d(new Date(), { dateStyle: "long" })}</p>
      <p>{t("status.pick", { s: "open" })}</p>
    </main>
  )
}
