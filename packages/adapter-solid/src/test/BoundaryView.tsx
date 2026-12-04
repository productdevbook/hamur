import { useError } from "../index.ts"

export default function BoundaryView(props: { error: { status: number; message: string }; clearError: () => void }) {
  const seen = useError()
  return (
    <section>{`Boundary ${props.error.status} ${props.error.message} ${seen()?.message} ${typeof props.clearError}`}</section>
  )
}
