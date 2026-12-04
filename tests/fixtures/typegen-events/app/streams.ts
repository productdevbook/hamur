import { $fetch } from "hamur/app"
import { $fetch as serverFetch } from "hamur/server"

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const same = <_T extends true>() => {}

export async function streams(): Promise<void> {
  for await (const e of $fetch.stream("/api/ticks")) {
    same<Equal<typeof e.data, { n: number; at: string }>>()
    const text: string = e.text
    const name: string = e.event
    const id: string | undefined = e.id
    // @ts-expect-error a tick has `n`, not `count`
    void e.data.count
    void [text, name, id]
  }
  for await (const e of serverFetch.stream("/api/ticks")) same<Equal<typeof e.data, { n: number; at: string }>>()
  for await (const e of $fetch.stream("/api/other")) same<Equal<typeof e.data, unknown>>()
  const url: string = "/api/ticks"
  for await (const e of $fetch.stream(url)) same<Equal<typeof e.data, unknown>>()
}
