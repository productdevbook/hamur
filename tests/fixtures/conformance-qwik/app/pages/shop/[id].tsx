import { component$ } from "@qwik.dev/core"
import { loadShopId } from "#server"
import { read } from "@hamur/adapter-qwik"

export const reads = { shopId: read(loadShopId) }

export default component$(() => <h1>K61 product</h1>)
