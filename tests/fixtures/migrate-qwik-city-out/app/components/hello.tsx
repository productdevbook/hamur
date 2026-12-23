import { component$ } from "@qwik.dev/core";

export const Hello = component$<{ name: string }>(({ name }) => {
  return <p>Hello, {name}</p>;
});
