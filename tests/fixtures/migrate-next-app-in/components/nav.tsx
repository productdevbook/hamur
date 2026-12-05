"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter } from "next/navigation";

function Pending() {
  return useLinkStatus().pending ? <i>…</i> : null;
}

export function Nav() {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <nav data-path={pathname}>
      <Link href="/about">
        About <Pending />
      </Link>
      <button type="button" onClick={() => router.back()}>
        Back
      </button>
    </nav>
  );
}
