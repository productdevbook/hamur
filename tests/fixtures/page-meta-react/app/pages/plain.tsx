import { useRoute } from "@hamur/adapter-react"

export default function Plain() {
  return <p id="meta">{JSON.stringify(useRoute().meta)}</p>
}
