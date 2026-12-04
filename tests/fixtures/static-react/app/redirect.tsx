import { useHead } from "@hamur/adapter-react"

export default function Redirect({ from, to, status }: { from: string; to: string; status: number }) {
  useHead({ meta: [{ "http-equiv": "refresh", content: `0; url=${to}` }] })
  return (
    <main data-redirect={from}>
      <h1>{`Moved (${status})`}</h1>
      <a href={to}>{to}</a>
    </main>
  )
}
