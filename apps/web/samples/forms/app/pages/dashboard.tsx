import { Outlet, useData } from "@hamur/adapter-react"

export default function Dashboard() {
  const { account } = useData<{ account: { name: string } }>()
  return (
    <section>
      <h1>Hello, {account.name}</h1>
      <Outlet />
    </section>
  )
}
