import { component$ } from "@qwik.dev/core";
import { Hello } from "#app/components/hello";
import { Link, Outlet } from "@hamur/adapter-qwik";

export default component$(() => {
  return (
    <div>
      <nav>
        <Link to="/">Home</Link> <Link to="/docs">Docs</Link>
      </nav>
      <Hello name="layout" />
      <Outlet />
    </div>
  );
});
