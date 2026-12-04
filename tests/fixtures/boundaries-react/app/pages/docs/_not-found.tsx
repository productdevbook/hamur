import { useError } from "@hamur/adapter-react"

export default function DocsNotFound() {
  const error = useError()
  return <h2>{`Docs not found ${error?.status}`}</h2>
}
