import { Welcome } from "../welcome";
import { Link } from "@hamur/adapter-react";

export default function Home() {
  return (
    <main>
      <Welcome />
      <Link to="/blog">Blog</Link>
    </main>
  );
}
