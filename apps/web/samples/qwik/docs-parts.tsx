import { component$ } from "@qwik.dev/core"
import { Await, ClientOnly, DevOnly, Time, read, useData, useDeferred, useHydrated, useId } from "@hamur/adapter-qwik"
import { getReviews } from "#server"

export const reads = { reviews: read(getReviews, { id: "lamp" }, { lazy: true }) }

const Reviews = component$((props: { reviews: Promise<string[]> }) => {
  const reviews = useDeferred(props.reviews)
  return <p>{reviews.value.length} reviews</p>
})

export default component$(() => {
  const data = useData(reads)
  const hydrated = useHydrated()
  const id = useId()
  return (
    <main id={id}>
      <Await value={data.value.reviews} fallback={<p>Loading reviews</p>}>
        <Reviews reviews={data.value.reviews} />
      </Await>
      <ClientOnly fallback={<p>Loading the map</p>}>
        <p>The map</p>
      </ClientOnly>
      <DevOnly>
        <p>Only under hamur dev</p>
      </DevOnly>
      <Time datetime="2026-03-04T05:06:07Z" relative />
      <p>{hydrated.value ? "Ready" : "Loading"}</p>
    </main>
  )
})
