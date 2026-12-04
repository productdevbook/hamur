import { useRoute } from "@hamur/adapter-solid"

export const meta = { serverOnly: true }

export default function Doc() {
  return <h1>{`Doc ${String(useRoute()().params.slug)}`}</h1>
}
