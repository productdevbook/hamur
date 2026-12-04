import { useAsyncData } from "@hamur/adapter-solid"

export default function AsyncError() {
  const { error } = useAsyncData("k35", async (): Promise<string> => {
    throw new Error("k35-secret")
  })
  const failure = () => error() as { message?: string; status?: number } | undefined
  return (
    <main>
      <h1>Async error</h1>
      <p>{`Error: ${failure()?.message} (${failure()?.status})`}</p>
    </main>
  )
}
