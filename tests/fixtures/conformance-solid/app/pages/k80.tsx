import { Link, useData } from "@hamur/adapter-solid"
import k80ctx from "../middleware/k80ctx.ts"

export const meta = { middleware: [k80ctx] }

export default function K80() {
  const data = useData() as () => { user: string; greeting: string; side: string }
  return (
    <main>
      <h1>K80</h1>
      <p>{`K80 user: ${data().user} · ${data().greeting} · set on ${data().side}`}</p>
      <p>
        <Link to="/k80?again=1">K80 again</Link>
      </p>
    </main>
  )
}
