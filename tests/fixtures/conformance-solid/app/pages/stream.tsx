import { Await, read, searchParam, useData, useHead } from "@hamur/adapter-solid"
import type { PageMeta } from "hamur/app"
import { loadStreamChild } from "#server"

export const reads = {
  child: read(loadStreamChild, { hold: searchParam("hold"), release: searchParam("release") }, { lazy: true }),
}

export const meta = { rules: { stream: true } } satisfies PageMeta

function Child(props: { text: string }) {
  useHead({ meta: [{ name: "k67-child", content: "set" }] })
  return <p id="k67-child">{props.text}</p>
}

export default function K67Stream() {
  const data = useData(reads)
  return (
    <main>
      <h1>K67 stream</h1>
      <Await resolve={data().child} fallback={<p id="k67-pending">K67 pending</p>}>
        {(text) => <Child text={text} />}
      </Await>
    </main>
  )
}
