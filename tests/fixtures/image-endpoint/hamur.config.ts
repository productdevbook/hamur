import image from "@hamur/image"

export default {
  framework: "html",
  app: { scripts: false },
  use: [image({ widths: [320, 640] })],
}
