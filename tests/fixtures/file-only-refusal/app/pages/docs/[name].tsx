import { read, useData } from "@hamur/adapter-react"

const getTitle = () => "Docs"

export const meta = { dynamicParams: false }
export const entries = [{ name: "intro" }, { name: "guide" }]
export const reads = { title: read(getTitle) }

export default function Doc() {
  const { title } = useData(reads)
  return <h1>{`refusal-docs-page-marker ${title}`}</h1>
}
