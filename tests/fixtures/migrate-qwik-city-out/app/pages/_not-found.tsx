import { component$ } from "@qwik.dev/core";
import { useHead } from "@hamur/adapter-qwik";

export default component$(() => {
  useHead(() => ({ title: "Not found" }));
  return <h1>Nothing here</h1>;
});
