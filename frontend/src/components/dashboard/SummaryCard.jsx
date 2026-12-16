function SummaryCard({ title, amount }) {
  return (
    <div className="summary-card">
      <p>{title}</p>
      <h2 className="mono-amount">₹{amount}</h2>
    </div>
  );
}

export default SummaryCard;
