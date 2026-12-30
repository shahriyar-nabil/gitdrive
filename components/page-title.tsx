export function PageTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="mb-6 border-b pb-4">
      <h1 className="text-2xl">{title}</h1>
      <p className="mt-1 truncate text-sm text-muted-foreground">{eyebrow}</p>
    </div>
  );
}
