import { useState } from "react"
import { Link, useApp, useData, read } from "@hamur/adapter-react"
import { Money, Tag } from "../../shared/money.ts"
import { double, loadPrice } from "#server"

export const reads = { price: read(loadPrice) }

export default function Price() {
  const {
    price: { price },
  } = useData(reads)
  const tag = useApp().state.get("tag")
  const [result, setResult] = useState("idle")
  const run = async () => {
    const out = await double(price)
    setResult(out instanceof Money ? `Money ${out.format()}` : `plain ${JSON.stringify(out)}`)
  }
  return (
    <main>
      <h1>Price</h1>
      <p id="price">{price instanceof Money ? `Money ${price.format()}` : `plain ${JSON.stringify(price)}`}</p>
      <p id="tag">{tag instanceof Tag ? `Tag ${tag.label}` : `plain ${JSON.stringify(tag)}`}</p>
      <button type="button" onClick={run}>
        Double
      </button>
      <output id="result">{result}</output>
      <Link to="/">Home</Link>
    </main>
  )
}
