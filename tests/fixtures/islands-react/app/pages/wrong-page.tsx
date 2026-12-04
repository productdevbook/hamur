import { Island } from "@hamur/adapter-react"
import Counter from "../islands/Counter.tsx"

export default function WrongPage() {
  return <Island component={Counter} props={{ start: 0, label: "x" }} />
}
