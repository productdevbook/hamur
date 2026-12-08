import { component$, Slot } from "@qwik.dev/core";

export const Note = component$(() => {
  return (
    <aside class="note">
      <Slot />
    </aside>
  );
});

export const useMDXComponents = () => ({ Note });
