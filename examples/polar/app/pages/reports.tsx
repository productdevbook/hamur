import { read, useData } from "@hamur/adapter-react"
import { listReports } from "#server"

export const reads = { reports: read(listReports) }

export default function Reports() {
  const { reports } = useData(reads)
  return (
    <main>
      <h1>Reports</h1>
      <ul>
        {reports.map(({ id, title }) => (
          <li key={id}>{title}</li>
        ))}
      </ul>
    </main>
  )
}
