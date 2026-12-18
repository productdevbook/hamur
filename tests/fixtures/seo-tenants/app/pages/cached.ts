import { useData, useSiteConfig } from "@hamur/adapter-html"

export default function Cached(): string {
  const { render } = useData<{ render: number }>()
  return `<main><p>tenant ${useSiteConfig().tenant} render ${render}</p></main>`
}
