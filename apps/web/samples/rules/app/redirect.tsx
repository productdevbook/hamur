import { useHead } from "@hamur/adapter-react"

export default function Redirect({
  from,
  to,
  status,
}: {
  from: string
  to: string
  status: 301 | 302 | 303 | 307 | 308
}) {
  useHead({ meta: [{ "http-equiv": "refresh", content: `0; url=${to}` }] })
  return (
    <main data-from={from}>
      <h1>{`Moved (${status})`}</h1>
      <a href={to}>{to}</a>
    </main>
  )
}
