import { useError } from "@hamur/adapter-solid"

export default function FailError() {
  const error = useError()
  return <h2>{`Fail boundary ${error()?.status}`}</h2>
}
