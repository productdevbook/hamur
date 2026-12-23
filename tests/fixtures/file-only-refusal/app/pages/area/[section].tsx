import { Outlet, read, useData } from "@hamur/adapter-react"

const getLabel = () => "Area"

export const meta = { dynamicParams: false }
export const entries = [{ section: "a" }]
export const reads = { label: read(getLabel) }

export default function Area() {
  const { label } = useData(reads)
  return (
    <section>
      <h1>{`refusal-area-page-marker ${label}`}</h1>
      <Outlet />
    </section>
  )
}
