"use client";

export default function PageError({ error }: { error: Error }) {
  return <p>The page failed: {error.message}</p>;
}
