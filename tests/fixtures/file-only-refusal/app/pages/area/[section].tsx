import { Outlet, useData } from "@hamur/adapter-react"

export default function Area() {
  const { label } = useData<{ label: string }>()
  return (
    <section>
      <h1>{`refusal-area-page-marker ${label}`}</h1>
      <Outlet />
    </section>
  )
}
