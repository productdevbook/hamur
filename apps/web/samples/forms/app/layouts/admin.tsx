import type { ReactNode } from "react"
import { useData } from "@hamur/adapter-react"

export default function Admin({ children }: { children?: ReactNode }) {
  const { account } = useData<{ account: { name: string } }>()
  return (
    <div>
      <nav>Signed in as {account.name}</nav>
      {children}
    </div>
  )
}
