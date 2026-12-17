import { component$ } from "@qwik.dev/core"
import { Link, useRoute } from "@hamur/adapter-qwik"

export const RouteAlone = component$(() => <p>{useRoute().path}</p>)

export const PathLinkAlone = component$(() => <Link to="/about">About</Link>)

export const NamedLinkAlone = component$(() => <Link to={{ name: "about" }}>About</Link>)
