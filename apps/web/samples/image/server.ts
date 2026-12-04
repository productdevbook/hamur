import { getImage, getSizes } from "@hamur/image/server"
import { defineHandler } from "hamur/server"

export const apiImage = defineHandler({
  route: "/api/image",
  method: "GET",
  raw: true,
  handler() {
    return {
      photo: getImage("/photos/a.jpg", { width: 600 }).url,
      avatar: getImage("/photos/a.jpg", {}, { preset: "avatar" }).url,
      sizes: getSizes("/photos/a.jpg", { sizes: "100vw md:50vw" }),
    }
  },
})
