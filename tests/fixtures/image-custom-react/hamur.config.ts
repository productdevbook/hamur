import image from "@hamur/image"

export default {
  framework: "react",
  use: [
    image({
      provider: "mycdn",
      providers: { mycdn: { provider: "./app/image-provider.ts", options: { base: "https://img.example.com" } } },
      presets: { avatar: { modifiers: { width: 64, height: 64, fit: "cover" } } },
    }),
  ],
}
