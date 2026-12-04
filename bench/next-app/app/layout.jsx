import Header from "./header.jsx"

export const metadata = { title: "Benchmark app" }

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <div>
          <Header />
          {children}
        </div>
      </body>
    </html>
  )
}
