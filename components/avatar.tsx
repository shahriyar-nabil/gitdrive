import { cn } from "@/lib/utils";

/** The user's picture, or their first letter. Size it with a class. */
export function Avatar({ name, src, className }: { name: string; src?: string; className?: string }) {
  if (src) return <img src={src} alt="" className={cn("shrink-0 rounded-full object-cover", className)} />;
  return (
    <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-full bg-brand-soft font-semibold text-brand uppercase", className)}>
      {[...name][0]}
    </span>
  );
}
