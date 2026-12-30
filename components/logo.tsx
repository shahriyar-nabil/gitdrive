export function Logo() {
  return (
    <span className="flex items-center gap-2 font-heading text-xl font-extrabold tracking-tight">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon.svg" alt="" width={28} height={28} />
      <span>gitdrive<span className="text-brand">.</span></span>
    </span>
  );
}
