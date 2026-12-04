import { useError } from "@hamur/adapter-preact"

export default function K61PageNotFound() {
  const error = useError()
  return <h1>{`K61 page not found ${error?.status}`}</h1>
}
