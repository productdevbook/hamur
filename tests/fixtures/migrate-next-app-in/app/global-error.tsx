"use client";

export default function GlobalError({ error }: { error: Error }) {
  return <p>The app failed: {error.message}</p>;
}
