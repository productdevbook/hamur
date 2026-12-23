import { component$ } from "@qwik.dev/core";
import type { DocumentHead } from "@qwik.dev/router";

export default component$(() => <h1>Nothing here</h1>);

export const head: DocumentHead = () => ({ title: "Not found" });
