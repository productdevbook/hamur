import { Await, useData, useHead } from "@hamur/adapter-solid"
import type { PageMeta } from "hamur/app"

export const meta = { rules: { stream: true } } satisfies PageMeta

function Child(props: { text: string }) {
  useHead({ meta: [{ name: "k67-child", content: "set" }] })
  return <p id="k67-child">{props.text}</p>
}

export default function K67Stream() {
  const data = useData<{ child: Promise<string> }>()
  return (
    <main>
      <h1>K67 stream</h1>
      <Await resolve={data().child} fallback={<p id="k67-pending">K67 pending</p>}>
        {(text) => <Child text={text} />}
      </Await>
    </main>
  )
}
