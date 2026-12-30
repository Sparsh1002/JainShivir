export function Ring({ value, total, text, label, urgent }: {
  value: number; total: number; text: string | number; label: string; urgent?: boolean;
}) {
  return (
    <div className="ring" role="timer" aria-label={label} data-urgent={urgent}>
      <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
        <circle cx="60" cy="60" r="55" />
        <circle className="ring-on" cx="60" cy="60" r="55" pathLength={total}
          strokeDasharray={`${Math.min(total, Math.max(0, value))} ${total}`} />
      </svg>
      <p aria-hidden="true">{text}</p>
    </div>
  );
}
