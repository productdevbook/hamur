export default function InvoicePaid(props: { invoiceId: string; amount: number }) {
  return (
    <div style={{ fontFamily: "system-ui, sans-serif", padding: "24px" }}>
      <h1 style={{ fontSize: "20px" }}>Invoice {props.invoiceId} is paid</h1>
      <p>We received {props.amount} USD. Thank you.</p>
      <p>
        <a href={`/invoices/${encodeURIComponent(props.invoiceId)}`}>Open the invoice</a>
      </p>
    </div>
  )
}
