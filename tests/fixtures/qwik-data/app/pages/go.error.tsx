import { component$ } from "@qwik.dev/core"
import type { QRL } from "@qwik.dev/core"
import type { ErrorPageProps } from "hamur/app"
import { Boundary } from "../components/boundary.tsx"

export default component$((props: { error: ErrorPageProps; clearError: QRL<() => void> }) => (
  <Boundary error={props.error} clearError={props.clearError} />
))
