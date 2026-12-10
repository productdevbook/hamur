import { Island } from "@hamur/adapter-react"
import VueCounter from "#app/islands/vue/Counter"

export default function LazyVue() {
  return <Island component={VueCounter} props={{ start: 30, label: "Lazy" }} />
}
