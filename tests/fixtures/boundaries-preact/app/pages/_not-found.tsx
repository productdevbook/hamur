import { useError } from "@hamur/adapter-preact"

export default function PageNotFound() {
  const error = useError()
  return <h1>{`Page not found ${error?.status}`}</h1>
}
