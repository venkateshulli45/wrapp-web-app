export default function AdminHelp() {
  return (
    <>
      <h1>Help and policies</h1>
      <div className="panel">
        <h3>Order processing</h3>
        <p className="muted">Move an order one step at a time: placed, processing, packed, shipped, delivered. Cancel only before it is packed. Add a tracking reference when you ship.</p>
        <h3>Returns and refunds</h3>
        <p className="muted">Record pickup. After a verified pickup the refund is handed to the owner. Do not mark a refund complete yourself.</p>
        <h3>Escalations</h3>
        <p className="muted">Payment disputes, refund exceptions, policy changes and permission requests go to the owner.</p>
      </div>
    </>
  );
}
