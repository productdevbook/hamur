import { Link, useHead } from "@hamur/adapter-react"

const PLANS = [
  { name: "Free", price: "$0", features: ["One project", "Community support"] },
  { name: "Pro", price: "$12 a month", features: ["Unlimited projects", "Email support"] },
]

export default function Home() {
  useHead({ title: "{{name}}" })
  return (
    <main>
      <h1>{"{{name}}"}</h1>
      <p>Sign in to see your dashboard. The demo account is ada@example.com with the password analytical-engine.</p>
      <section>
        {PLANS.map((plan) => (
          <article key={plan.name}>
            <h2>
              {plan.name}: {plan.price}
            </h2>
            <ul>
              {plan.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
          </article>
        ))}
      </section>
      <Link to="/login">Log in</Link>
    </main>
  )
}
