import { Await, useData, useHead, read } from "@hamur/adapter-solid"
import { loadStreamOffChild } from "#server"

export const reads = { child: read(loadStreamOffChild, undefined, { lazy: true }) }

function Child(props: { text: string }) {
  useHead({ meta: [{ name: "k67-child", content: "set" }] })
  return <p id="k67-child">{props.text}</p>
}

export default function K67StreamOff() {
  const data = useData(reads)
  return (
    <main>
      <h1>K67 stream off</h1>
      <Await resolve={data().child} fallback={<p id="k67-pending">K67 pending</p>}>
        {(text) => <Child text={text} />}
      </Await>
    </main>
  )
}
