import { defineConfig } from "vite";
import { qwikVite } from "@qwik.dev/core/optimizer";
import { qwikRouter } from "@qwik.dev/router/vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig(() => ({
  plugins: [
    qwikRouter({ mdx: { providerImportSource: "~/components/mdx-components" } }),
    qwikVite(),
    tsconfigPaths(),
  ],
}));
