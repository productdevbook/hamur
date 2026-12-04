import { useRoute } from "../index.ts"

export default function Bare() {
  return <p>{useRoute()().path}</p>
}
