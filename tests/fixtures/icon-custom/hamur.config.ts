import icon from "@hamur/icon"

export default {
  framework: "html",
  use: [
    icon({
      customCollections: [
        { prefix: "brand", dir: "./app/assets/icons" },
        { prefix: "social", dir: "./app/assets/social", recursive: true },
      ],
    }),
  ],
}
