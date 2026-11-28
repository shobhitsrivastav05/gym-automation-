export default function MemberAvatar({ name = '', photo = '', size = 'md' }) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'GM';

  const dims =
    size === 'lg'
      ? 'w-14 h-14 text-lg'
      : size === 'sm'
      ? 'w-8 h-8 text-xs'
      : 'w-10 h-10 text-sm';

  if (photo) {
    return (
      <img
        src={photo}
        alt={name}
        className={`${dims} rounded-xl object-cover border border-white/10 shrink-0 bg-zinc-900`}
      />
    );
  }

  return (
    <div
      className={`${dims} rounded-xl bg-gradient-to-br from-red-600/30 to-zinc-900 border border-red-500/30 text-red-200 font-bold flex items-center justify-center shrink-0`}
    >
      {initials}
    </div>
  );
}
