import { useError } from "@hamur/adapter-solid"

export default function DocsNotFound() {
  const error = useError()
  return <h2>{`Docs not found ${error()?.status}`}</h2>
}
