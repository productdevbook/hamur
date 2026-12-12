import { useError } from "@hamur/adapter-react"

export default function PageNotFound() {
  const error = useError()
  return <h1>{`refusal-not-found-marker ${error?.status} ${error?.message}`}</h1>
}
