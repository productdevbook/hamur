import { component$ } from "@qwik.dev/core";
import { Outlet } from "@hamur/adapter-qwik";

export default component$(() => {
  return (
    <section>
      <Outlet />
    </section>
  );
});
