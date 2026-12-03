import Link from "next/link";
import type { ReactNode } from "react";
import { LifecycleRing } from "@/components/ds/lifecycle-ring";

/** Assignment card with the lifecycle orbit (overview pages). */
export function AssignmentCard({
  href,
  title,
  who,
  status,
  next,
  index,
  children,
}: {
  href: string;
  title: string;
  who: ReactNode;
  status: ReactNode;
  next?: ReactNode;
  index: number;
  children?: ReactNode;
}) {
  return (
    <Link href={href} className="card-inset grid grid-cols-1 items-center gap-3 transition hover:border-line-2 sm:grid-cols-[1fr_150px]">
      <div className="min-w-0">
        <h3 className="truncate text-[15.5px] font-bold tracking-[-0.01em]">{title}</h3>
        <div className="mt-0.5 truncate text-[12.5px] text-ink-4">{who}</div>
        {children}
        <div className="mt-3.5 flex flex-wrap items-center gap-2.5 text-[12.5px]">
          {status}
          {next && <span className="text-ink-3">{next}</span>}
        </div>
      </div>
      <div className="hidden justify-self-end sm:block">
        <LifecycleRing index={index} />
      </div>
    </Link>
  );
}
