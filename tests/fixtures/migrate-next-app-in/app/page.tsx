import Link from "next/link";
import { Welcome } from "./welcome";

export default function Home() {
  return (
    <main>
      <Welcome />
      <Link href="/blog">Blog</Link>
    </main>
  );
}
