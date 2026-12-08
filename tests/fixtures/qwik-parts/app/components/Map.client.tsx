import { component$ } from "@qwik.dev/core"

export default component$((props: { label: string }) => <p id="map">Map: {props.label}</p>)
