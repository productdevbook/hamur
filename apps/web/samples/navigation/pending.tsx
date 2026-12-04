import type { ReactNode } from "react"
import { Link, useLinkStatus, useLoadingIndicator, useNavigation } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"

export const meta = { pendingMs: 150, pendingMinMs: 400 } satisfies PageMeta

function Label({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus()
  return (
    <>
      {children}
      {pending ? " ..." : null}
    </>
  )
}

export default function Reports() {
  const navigation = useNavigation()
  const indicator = useLoadingIndicator({ throttle: 100 })
  return (
    <nav aria-busy={navigation.pending}>
      <Link to="/reports" pendingClass="is-pending">
        <Label>Reports</Label>
      </Link>
      <progress value={indicator.progress} max={100} hidden={!indicator.isLoading} />
    </nav>
  )
}
