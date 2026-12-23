import type { ReactNode } from "react"
import { read, useData } from "@hamur/adapter-react"
import { getAccount } from "#server"

export const reads = { account: read(getAccount) }

export default function Admin({ children }: { children?: ReactNode }) {
  const { account } = useData(reads)
  return (
    <div>
      <nav>Signed in as {account.name}</nav>
      {children}
    </div>
  )
}
