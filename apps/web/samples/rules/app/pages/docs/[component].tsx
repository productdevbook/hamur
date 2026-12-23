import { useData } from "@hamur/adapter-react"
import { param, read, searchParam } from "hamur/app"
import { getComponentPage, listComponentPages } from "#server"

export const entries = listComponentPages
export const reads = {
  page: read(getComponentPage, { component: param("component"), framework: searchParam("framework") }),
}

export default function ComponentDocs() {
  const { page } = useData(reads)
  return (
    <h1>
      {page.component} for {page.framework}
    </h1>
  )
}
