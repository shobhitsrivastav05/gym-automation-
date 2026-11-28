export default function StatusBadge({ status, label }) {
  const text = label || status || 'Unknown';
  const normalized = String(status).toLowerCase();

  let classes = 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30';
  let dot = 'bg-zinc-400';

  if (['active', 'paid', 'available', 'checked out'].includes(normalized)) {
    classes = 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
    dot = 'bg-emerald-400';
  } else if (['pending', 'partial', 'in session', 'present', 'expiring soon'].includes(normalized)) {
    classes = 'bg-amber-500/15 text-amber-400 border-amber-500/30';
    dot = 'bg-amber-400';
  } else if (['expired', 'overdue', 'on leave'].includes(normalized)) {
    classes = 'bg-red-500/15 text-red-400 border-red-500/30';
    dot = 'bg-red-500';
  } else if (['inactive', 'off duty'].includes(normalized)) {
    classes = 'bg-zinc-700/30 text-zinc-400 border-zinc-600/40';
    dot = 'bg-zinc-500';
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${classes}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
      {text}
    </span>
  );
}
