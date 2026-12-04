import { Await, useData } from "@hamur/adapter-solid"

export default function K68DeferredFail() {
  const data = useData<{ slow: Promise<number> }>()
  return (
    <main>
      <h1>K68 deferred fail</h1>
      <Await
        resolve={data().slow}
        fallback={<p id="k68-waiting">K68 waiting</p>}
        error={() => <p id="k68-error">K68 error</p>}
      >
        {(value) => <p id="k68-slow">{`K68 slow: ${value}`}</p>}
      </Await>
    </main>
  )
}
