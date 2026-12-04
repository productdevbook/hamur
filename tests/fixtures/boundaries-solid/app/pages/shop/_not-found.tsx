import { useError } from "@hamur/adapter-solid"

export default function ShopNotFound() {
  const error = useError()
  return <h2>{`Shop not found ${error()?.status}`}</h2>
}
