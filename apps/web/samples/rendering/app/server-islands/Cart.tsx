import { useCookie } from "@hamur/adapter-react"

export default function Cart() {
  const [items] = useCookie<string>("cart-items")
  return <p>{`${items ?? 0} items in your cart`}</p>
}
