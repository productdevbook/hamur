export default {
  plugins: [
    {
      postcssPlugin: "brand",
      Declaration: {
        color(decl) {
          if (decl.value === "brand") decl.value = "#f00"
        },
      },
    },
  ],
}
