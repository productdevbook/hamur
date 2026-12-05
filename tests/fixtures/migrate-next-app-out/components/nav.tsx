"use client";

import { usePathname } from "next/navigation";
import { Link, useLinkStatus, useRouter } from "@hamur/adapter-react";

function Pending() {
  return useLinkStatus().pending ? <i>…</i> : null;
}

export function Nav() {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <nav data-path={pathname}>
      <Link to="/about">
        About <Pending />
      </Link>
      <button type="button" onClick={() => router.back()}>
        Back
      </button>
    </nav>
  );
}
