// Read-only star display. value can be a decimal (4.5 shows a half star).
export default function Stars({ value = 0, size = '1rem' }) {
  return (
    <span className="stars" style={{ fontSize: size }} role="img" aria-label={`${value} / 5`}>
      <span className="stars-bg">★★★★★</span>
      <span className="stars-fg" style={{ width: `${Math.max(0, Math.min(5, value)) * 20}%` }}>★★★★★</span>
    </span>
  );
}
