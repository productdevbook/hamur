import { Island, useRoute } from "@hamur/adapter-solid"
import Counter from "./Counter.tsx"

export default function Panel() {
  const route = useRoute()
  return (
    <section>
      <p id="where">{`${route().name}|${route().matched.length}|${route().hash}|${Object.keys(route().meta).length}`}</p>
      <Island component={Counter} props={{ start: 5, label: "Inner" }} />
    </section>
  )
}
