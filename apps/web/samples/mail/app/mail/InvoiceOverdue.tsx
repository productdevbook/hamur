export default function InvoiceOverdue(props: { invoiceId: string; days: number }) {
  return (
    <div style={{ fontFamily: "system-ui, sans-serif", padding: "24px" }}>
      <h1 style={{ fontSize: "20px" }}>Invoice {props.invoiceId} is overdue</h1>
      <p>It was due {props.days} days ago.</p>
      <p>
        <a href={`/invoices/${encodeURIComponent(props.invoiceId)}`}>Pay the invoice</a>
      </p>
    </div>
  )
}
