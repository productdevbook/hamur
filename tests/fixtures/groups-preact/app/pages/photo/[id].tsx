import { useRoute } from "@hamur/adapter-preact"

export default function Photo() {
  return <h1>{`Photo ${useRoute().params.id}`}</h1>
}
