import { useData } from "@hamur/adapter-html"

export default function Cached(): string {
  const { tenant, render } = useData<{ tenant: string; render: number }>()
  return `<main><p>tenant ${tenant} render ${render}</p></main>`
}
