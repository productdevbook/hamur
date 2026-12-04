import { useError } from "@hamur/adapter-solid"

export default function K61PageNotFound() {
  const error = useError()
  return <h1>{`K61 page not found ${error()?.status}`}</h1>
}
