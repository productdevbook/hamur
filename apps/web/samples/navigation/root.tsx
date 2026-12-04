import type { ReactNode } from "react"
import { Announcer, LoadingIndicator, RouteAnnouncer } from "@hamur/adapter-react"

export default function App({ children }: { children?: ReactNode }) {
  return (
    <>
      <LoadingIndicator color="#0a7" height={2} />
      <RouteAnnouncer />
      <Announcer />
      <main>{children}</main>
    </>
  )
}
