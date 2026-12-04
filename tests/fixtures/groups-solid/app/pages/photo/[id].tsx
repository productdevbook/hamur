import { useRoute } from "@hamur/adapter-solid"

export default function Photo() {
  const route = useRoute()
  return <h1>{`Photo ${route().params.id}`}</h1>
}
