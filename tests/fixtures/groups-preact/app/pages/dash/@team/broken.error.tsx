import { useError } from "@hamur/adapter-preact"

export default function TeamBrokenError() {
  const error = useError()
  return <p>{`Team failed ${error?.status}`}</p>
}
