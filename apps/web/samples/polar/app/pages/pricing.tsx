import { Form, Link, read, useAction, useData } from "@hamur/adapter-react"
import { AuthState } from "@hamur/auth/react"
import type { Product } from "@hamur/polar/server"
import { buyHandbook, buyPro, listProducts } from "#server"

export const reads = { products: read(listProducts) }

const BUY = { "pro-monthly": buyPro, handbook: buyHandbook }

const WHY = {
  subscribed: "You have a plan already.",
  unpaid: "The last payment of your plan failed. Pay it from your account page.",
  elsewhere: "You have another plan of ours already.",
  owned: "You have this already.",
  quantity: "Choose an available quantity.",
  discount: "This discount is unavailable. You have not been charged.",
  busy: "Your checkout is being made. Try again in a moment.",
  email: "Confirm your email address first, or use another one.",
}

function price({ price, interval, intervalCount }: Product): string {
  if (!price) return "See price at checkout"
  const format = new Intl.NumberFormat("en", { style: "currency", currency: price.currency })
  const amount = format.format(price.amount / 10 ** (format.resolvedOptions().maximumFractionDigits ?? 2))
  if (!interval) return amount
  return intervalCount === 1 ? `${amount} a ${interval}` : `${amount} every ${intervalCount} ${interval}s`
}

function Offer({ product }: { product: Product }) {
  const action = BUY[product.name]
  const { failure, pending } = useAction(action)
  return (
    <section>
      <h2>{product.title}</h2>
      <p>{price(product)}</p>
      <AuthState>
        {({ loggedIn }) =>
          loggedIn ? (
            <Form action={action}>
              <button disabled={pending}>Buy</button>
            </Form>
          ) : (
            <Link to="/login">Log in to buy</Link>
          )
        }
      </AuthState>
      {failure ? <p role="alert">{WHY[failure.data.reason]}</p> : null}
    </section>
  )
}

export default function Pricing() {
  const { products } = useData(reads)
  return (
    <main>
      <h1>Pricing</h1>
      {products.length === 0 && <p>Nothing is on sale right now.</p>}
      {products.map((product) => (
        <Offer key={product.name} product={product} />
      ))}
    </main>
  )
}
