import { useError } from "@hamur/adapter-preact"

export default function K61ShopNotFound() {
  const error = useError()
  return <h2>{`K61 shop not found ${error?.status}`}</h2>
}
