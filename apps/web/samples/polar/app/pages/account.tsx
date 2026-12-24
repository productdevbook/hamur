import { Form, read, useAction, useData } from "@hamur/adapter-react"
import { getMyBilling, manage } from "#server"

export const reads = { billing: read(getMyBilling) }

const date = (time: string) => new Date(time).toLocaleDateString("en", { dateStyle: "long", timeZone: "UTC" })

export default function Account() {
  const { billing } = useData(reads)
  const { failure, pending } = useAction(manage)
  return (
    <main>
      <h1>Account</h1>
      {billing.activating.length ? <p>Your payment has arrived. Access opens in a moment.</p> : null}
      {billing.subscriptions.map(({ id, product, renewsAt, endsAt }) => (
        <p key={id}>
          {product},{" "}
          {renewsAt ? `current period ends on ${date(renewsAt)}` : endsAt ? `ends on ${date(endsAt)}` : "active"}
        </p>
      ))}
      <Form action={manage}>
        <button disabled={pending}>Manage billing</button>
      </Form>
      {failure ? <p role="alert">You have not bought anything yet.</p> : null}
    </main>
  )
}
