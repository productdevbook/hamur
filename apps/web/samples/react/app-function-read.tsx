import { useData } from "@hamur/adapter-react"
import { createError, param, read, type ReadContext } from "hamur/app"

async function fetchStock({ id }: { id: string }, { signal, runtimeConfig }: ReadContext): Promise<{ left: number }> {
  const response = await fetch(`${runtimeConfig.public.apiBase}/stock/${encodeURIComponent(id)}`, { signal })
  if (!response.ok) throw createError({ status: response.status })
  return response.json()
}

export const reads = { stock: read(fetchStock, { id: param("id") }) }

export default function Stock() {
  const { stock } = useData(reads)
  return <p>{stock.left} left</p>
}
