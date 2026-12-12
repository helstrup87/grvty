import Link from "next/link";
import { getTranslations, getLocale } from "next-intl/server";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { weekStart } from "@/lib/billing";
import { weekLabel } from "@/lib/next-steps";
import { dec, formatNumber } from "@/lib/money";
import { Badge, Card, Empty, Notice, PageHeader, cn } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { deleteTime, logTime, submitWeekAll } from "./actions";

const DAY = 86400000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const parse = (v?: string) => {
  const d = v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00Z`) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
};
const statusTone = { DRAFT: "neutral", SUBMITTED: "amber", APPROVED: "green", REJECTED: "pink" } as const;
const statusBar = { DRAFT: "bg-line-2", SUBMITTED: "bg-warning", APPROVED: "bg-success", REJECTED: "bg-danger" } as const;

/**
 * Tid: vælg uge og dag, se dagens poster som kort, registrér for den valgte dag og indsend ugen.
 * På mobil ligger "Indsend uge" fast over bundbjælken (DESIGN.md › Layout › Mobil).
 */
export default async function TimePage({ searchParams }: { searchParams: Promise<{ week?: string; day?: string; error?: string; over?: string; full?: string; left?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const t = await getTranslations("time");
  const locale = await getLocale();

  const today = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()));
  const ws = weekStart(parse(sp.week) ?? parse(sp.day) ?? today);
  const days = Array.from({ length: 7 }, (_, i) => new Date(ws.getTime() + i * DAY));
  const pickedDay = parse(sp.day);
  const day = pickedDay && pickedDay >= ws && pickedDay < new Date(ws.getTime() + 7 * DAY) ? pickedDay : iso(ws) === iso(weekStart(today)) ? today : ws;
  const href = (w: Date, d?: Date) => `/time?week=${iso(w)}${d ? `&day=${iso(d)}` : ""}`;
  const here = href(ws, day);

  const memberships = await db.teamMember.findMany({
    where: { userId: user.id, status: "ACCEPTED", assignment: { status: "ACTIVE" } },
    include: { assignment: { include: { clientOrg: true } }, timeEntries: { where: { weekStart: ws }, orderBy: { createdAt: "asc" } } },
    orderBy: { createdAt: "asc" },
  });
  const loggable = memberships.filter((m) => m.rateUnit !== "FIXED");
  const entries = memberships.flatMap((m) => m.timeEntries.map((e) => ({ ...e, m })));
  const dayEntries = entries.filter((e) => iso(e.date) === iso(day));
  const unitWord = (unit: string, short = false, n?: unknown) =>
    unit === "DAY" ? (n != null && dec(n as string).eq(1) ? t("day") : t("days")) : short ? t("hoursShort") : t("hours");
  const qty = (list: { quantity: unknown; unit: string }[], short = false) => {
    const by = new Map<string, ReturnType<typeof dec>>();
    for (const e of list) by.set(e.unit, (by.get(e.unit) ?? dec(0)).add(e.quantity as string));
    return [...by.entries()].map(([u, v]) => `${formatNumber(v, locale)} ${unitWord(u, short, v)}`).join(" + ");
  };
  const drafts = entries.filter((e) => e.status === "DRAFT" || e.status === "REJECTED");
  const week = weekLabel(ws, locale);
  const dayName = (d: Date, style: "short" | "long") =>
    style === "short"
      ? d.toLocaleDateString(locale, { weekday: "short", timeZone: "UTC" }).replace(".", "")
      : d.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

  return (
    <div>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      {sp.error === "frame" ? (
        <div className="mb-4"><Notice tone="pink">{Number(sp.left) > 0 ? t("frameError", { left: formatNumber(Number(sp.left), locale) }) : t("frameUsedUp")}</Notice></div>
      ) : sp.error ? (
        <div className="mb-4"><Notice tone="pink">{t(`errors.${["team", "fixed", "quantity", "ended"].includes(sp.error) ? sp.error : "forbidden"}`)}</Notice></div>
      ) : null}
      {sp.over && <div className="mb-4"><Notice tone="amber">{t("overCap")}</Notice></div>}
      {sp.full && <div className="mb-4"><Notice tone="amber">{t("frameFull")}</Notice></div>}

      {memberships.length === 0 ? (
        <Empty>{t("noActive")}</Empty>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:gap-5 lg:grid-cols-[1.5fr_1fr]">
          <div className="min-w-0 space-y-3 sm:space-y-5">
            {/* Uge og dag */}
            <div>
              <div className="mb-2 flex items-center gap-2">
                <Link href={href(new Date(ws.getTime() - 7 * DAY))} scroll={false} className="btn-ghost h-9 w-9 px-0" aria-label={t("prevWeek")}>
                  <ChevronLeft size={18} />
                </Link>
                <div className="flex-1 text-center text-sm font-semibold text-ink">
                  {week} <span className="font-normal text-ink-4">· {qty(entries, true) || `0 ${t("hoursShort")}`}</span>
                </div>
                <Link href={href(new Date(ws.getTime() + 7 * DAY))} scroll={false} className="btn-ghost h-9 w-9 px-0" aria-label={t("nextWeek")}>
                  <ChevronRight size={18} />
                </Link>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {days.map((d) => {
                  const on = iso(d) === iso(day);
                  const has = entries.some((e) => iso(e.date) === iso(d));
                  const isToday = iso(d) === iso(today);
                  return (
                    <Link
                      key={iso(d)}
                      href={href(ws, d)}
                      scroll={false}
                      aria-current={on ? "date" : undefined}
                      className={cn(
                        "flex h-16 flex-col items-center justify-center gap-0.5 rounded-xl border text-[11px] capitalize transition",
                        on ? "border-cyan bg-cyan/10 text-ink ring-1 ring-cyan" : "border-line text-ink-4 hover:border-line-2",
                      )}
                    >
                      <span className={cn(isToday && !on && "text-cyan-ink")}>{dayName(d, "short")}</span>
                      <b className="text-base text-ink">{d.getUTCDate()}</b>
                      <i className={cn("h-[5px] w-[5px] rounded-full", has ? "bg-lilac" : "bg-transparent")} />
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Dagens poster */}
            <section className="rounded-[18px] border border-line bg-surface py-1.5 sm:py-2">
              <div className="flex items-baseline justify-between px-4 pb-1 pt-2.5 sm:px-[22px]">
                <h2 className="text-base font-bold tracking-[-0.01em] text-ink">{cap(dayName(day, "long"))}</h2>
                <span className="text-xs text-ink-4">{qty(dayEntries)}</span>
              </div>
              {dayEntries.length === 0 ? (
                <p className="px-4 pb-3 pt-1 text-sm text-ink-3 sm:px-[22px]">{t("noEntriesDay")}</p>
              ) : (
                <ul>
                  {dayEntries.map((e) => (
                    <li key={e.id} className="flex min-h-[60px] items-center gap-3 border-t border-line px-4 py-2.5 first:border-t-0 sm:px-[22px]">
                      <i className={cn("h-8 w-1.5 shrink-0 rounded-full", statusBar[e.status])} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-semibold text-ink">{e.m.assignment.clientOrg?.name ?? e.m.assignment.title}</div>
                        <div className="truncate text-[12.5px] text-ink-3">{e.description || e.m.assignment.title}</div>
                        {e.rejectionReason && <div className="text-[12.5px] text-danger">{e.rejectionReason}</div>}
                      </div>
                      {e.status !== "DRAFT" && <Badge tone={statusTone[e.status]}>{t(`status.${e.status}`)}</Badge>}
                      <span className="num shrink-0 font-bold text-ink">
                        {formatNumber(e.quantity, locale)} {unitWord(e.unit, true, e.quantity)}
                      </span>
                      {(e.status === "DRAFT" || e.status === "REJECTED") && (
                        <form action={deleteTime}>
                          <input type="hidden" name="id" value={e.id} />
                          <input type="hidden" name="returnTo" value={here} />
                          <button className="grid h-9 w-9 place-items-center rounded-lg text-ink-4 hover:bg-surface-2 hover:text-danger" aria-label={t("delete")}>
                            ✕
                          </button>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Registrér for den valgte dag */}
            {loggable.length > 0 ? (
              <Card title={t("logFor", { day: dayName(day, "long") })}>
                <form action={logTime} className="grid gap-3 sm:grid-cols-[1fr_110px] sm:items-end">
                  <input type="hidden" name="date" value={iso(day)} />
                  <input type="hidden" name="returnTo" value={here} />
                  {loggable.length > 1 ? (
                    <label className="sm:col-span-2">
                      <span className="label">{t("assignment")}</span>
                      <select name="assignmentId" className="input h-11 sm:h-[38px]">
                        {loggable.map((m) => (
                          <option key={m.id} value={m.assignmentId}>
                            {m.assignment.clientOrg?.name ? `${m.assignment.clientOrg.name} · ` : ""}
                            {m.assignment.title} ({unitWord(m.rateUnit)})
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <input type="hidden" name="assignmentId" value={loggable[0].assignmentId} />
                  )}
                  <label>
                    <span className="label">{t("description")}</span>
                    <input name="description" className="input h-11 sm:h-[38px]" />
                  </label>
                  <label>
                    <span className="label">{loggable.length === 1 ? unitWord(loggable[0].rateUnit) : t("quantity")}</span>
                    <input
                      name="quantity"
                      required
                      inputMode="decimal"
                      defaultValue={loggable[0].rateUnit === "DAY" ? "1" : "7,5"}
                      className="input num h-11 text-center text-base sm:h-[38px] sm:text-sm"
                    />
                  </label>
                  <SubmitButton className="btn-secondary h-11 w-full sm:col-span-2 sm:h-9 sm:w-auto sm:justify-self-start">
                    <Plus size={16} /> {t("log")}
                  </SubmitButton>
                </form>
              </Card>
            ) : (
              <p className="text-xs text-ink-4">{t("fixedNote")}</p>
            )}
          </div>

          {/* Ugen pr. opgave */}
          <Card title={t("weekPerAssignment", { week })} className="min-w-0 self-start">
            <ul className="-my-1">
              {memberships.map((m) => {
                const list = m.timeEntries;
                const st = list.some((e) => e.status === "REJECTED")
                  ? "REJECTED"
                  : list.some((e) => e.status === "DRAFT")
                    ? "DRAFT"
                    : list.some((e) => e.status === "SUBMITTED")
                      ? "SUBMITTED"
                      : list.length
                        ? "APPROVED"
                        : null;
                return (
                  <li key={m.id} className="flex items-center gap-3 border-t border-line py-3 first:border-t-0">
                    <div className="min-w-0 flex-1">
                      <Link href={`/assignments/${m.assignmentId}/time`} className="block truncate font-semibold text-ink hover:underline">
                        {m.assignment.title}
                      </Link>
                      <div className="truncate text-[12.5px] text-ink-4">{m.assignment.clientOrg?.name}</div>
                    </div>
                    {st && <Badge tone={statusTone[st]}>{t(`status.${st}`)}</Badge>}
                    <span className="num shrink-0 text-sm font-bold text-ink">{m.rateUnit === "FIXED" ? "–" : qty(list, true) || "0"}</span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 border-t border-line pt-3 text-xs text-ink-4">{t("noAutoApprove")}</p>
          </Card>
        </div>
      )}

      {/* Indsend ugen: fast over bundbjælken på mobil, et kort på større skærme */}
      {drafts.length > 0 && (
        <>
          <div className="h-20 sm:hidden" aria-hidden />
          <form
            action={submitWeekAll}
            className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 flex items-center gap-3 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur sm:static sm:mt-5 sm:rounded-[18px] sm:border sm:px-[22px] sm:py-4"
          >
            <input type="hidden" name="weekStart" value={iso(ws)} />
            <input type="hidden" name="returnTo" value={here} />
            <div className="min-w-0 flex-1 leading-tight">
              <div className="num font-bold text-ink">{qty(drafts, true)}</div>
              <div className="truncate text-xs text-ink-3">{t("readyToSubmit")}</div>
            </div>
            <SubmitButton className="btn-primary h-11 px-5 text-sm sm:h-9">{t("submitWeekN", { week: week.toLowerCase() })}</SubmitButton>
          </form>
        </>
      )}
    </div>
  );
}
