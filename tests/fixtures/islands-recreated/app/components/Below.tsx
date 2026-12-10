import { Island } from "@hamur/adapter-react"
import HtmlCounter from "#app/islands/html/Counter"

export default function Below() {
  return <Island component={HtmlCounter} props={{ start: 1, label: "Below" }} on="visible" />
}
