import { useError } from "@hamur/adapter-preact"

export default function ShopNotFound() {
  const error = useError()
  return <h2>{`Shop not found ${error?.status}`}</h2>
}
