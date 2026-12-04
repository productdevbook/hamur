import { useError } from "@hamur/adapter-solid"

export default function K61ShopNotFound() {
  const error = useError()
  return <h2>{`K61 shop not found ${error()?.status}`}</h2>
}
