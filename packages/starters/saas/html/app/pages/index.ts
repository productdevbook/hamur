import { Link, useHead } from "@hamur/adapter-html"

const PLANS = [
  { name: "Free", price: "$0", features: ["One project", "Community support"] },
  { name: "Pro", price: "$12 a month", features: ["Unlimited projects", "Email support"] },
]

export default function Home(): string {
  useHead({ title: "{{name}}" })
  const plans = PLANS.map(
    (plan) =>
      "<article><h2>" +
      plan.name +
      ": " +
      plan.price +
      "</h2><ul>" +
      plan.features.map((feature) => "<li>" + feature + "</li>").join("") +
      "</ul></article>",
  )
  return `<main>
  <h1>{{name}}</h1>
  <p>Sign in to see your dashboard. The demo account is ada@example.com with the password analytical-engine.</p>
  <section>${plans.join("")}</section>
  ${Link({ to: "/login", children: "Log in" })}
</main>`
}
