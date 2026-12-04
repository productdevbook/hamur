import { useError } from "@hamur/adapter-solid"

export default function PageNotFound() {
  const error = useError()
  return <h1>{`Page not found ${error()?.status}`}</h1>
}
