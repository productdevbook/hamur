import { a, b, trail } from "../../middleware/order.ts"

export const meta = { middleware: [a, b] }

export default function Order() {
  return <p id="trail">{trail.join(",")}</p>
}
