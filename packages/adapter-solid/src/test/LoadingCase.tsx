import { LoadingIndicator, useLoadingIndicator } from "../index.ts"

export default function LoadingCase() {
  return <LoadingIndicator color="red" height={5} />
}

export function Probe() {
  const indicator = useLoadingIndicator()
  return (
    <p>{`${Object.keys(indicator).sort().join(",")}|${indicator.progress()}|${indicator.isLoading()}|${indicator.error()}|${typeof indicator.start}`}</p>
  )
}
