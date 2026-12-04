import adapter from "@sveltejs/adapter-auto";

const config = {
  kit: {
    adapter: adapter(),
    paths: { base: "/docs" },
  },
};

export default config;
