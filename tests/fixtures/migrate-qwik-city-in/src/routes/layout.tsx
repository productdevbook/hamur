import { component$, Slot } from "@qwik.dev/core";
import { Link } from "@qwik.dev/router";
import { Hello } from "~/components/hello";

export default component$(() => {
  return (
    <div>
      <nav>
        <Link href="/">Home</Link> <Link href="/docs">Docs</Link>
      </nav>
      <Hello name="layout" />
      <Slot />
    </div>
  );
});
