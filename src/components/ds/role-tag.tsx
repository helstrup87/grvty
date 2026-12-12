import { cn } from "@/components/ui";

/**
 * Rollemærke for konti med begge roller: "Køb" (cyan) når kontoen handler som køber,
 * "Salg" (lilla) når den handler som sælger. Vises kun, når kontoen har begge roller.
 */
export function RoleTag({ role, children, className }: { role: "buy" | "sell"; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[11px] font-bold tracking-[0.02em] ring-1 ring-inset",
        role === "buy" ? "bg-cyan/10 text-ice ring-cyan/45" : "bg-lilac/10 text-lilac ring-lilac/45",
        className,
      )}
    >
      {children}
    </span>
  );
}
