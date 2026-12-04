import { useRoute } from "@hamur/adapter-react"

export default function Photo() {
  return <h1>{`Photo ${useRoute().params.id}`}</h1>
}
