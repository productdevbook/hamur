import { $fetch } from "hamur/app"

export async function firstTicks(signal: AbortSignal): Promise<number[]> {
  const seen: number[] = []
  for await (const e of $fetch.stream("/api/ticks", { signal })) {
    seen.push((e.data as { n: number }).n)
    if (seen.length === 3) break
  }
  return seen
}
