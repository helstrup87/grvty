"use client";
import { useId, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Check, Copy, X } from "lucide-react";
import { setCalendarFeed } from "@/lib/calendar-actions";

/**
 * Abonnér på Grvty-kalenderen i Google Kalender, Apple Kalender eller Outlook.
 * Linket er hemmeligt (ingen login), så man kan lave et nyt eller stoppe det.
 */
export function CalendarSubscribe({
  feedUrl,
  onClose,
}: {
  feedUrl: string | null;
  onClose: () => void;
}) {
  const t = useTranslations("ds.calFeed");
  const [url, setUrl] = useState(feedUrl);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(false);
  const [pending, start] = useTransition();
  const inputId = useId();

  const run = (mode: "create" | "rotate" | "stop") =>
    start(async () => {
      setError(false);
      setCopied(false);
      const r = await setCalendarFeed(mode);
      if (r.ok) setUrl(r.url);
      else setError(true);
    });

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      document.getElementById(inputId)?.focus();
    }
  };

  const webcal = url?.replace(/^https?:/, "webcal:");
  return (
    <div
      className="mt-3 rounded-[14px] border border-line-2 bg-surface-2 p-3.5"
      role="group"
      aria-label={t("title")}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-semibold text-ink">{t("title")}</div>
          <p className="mt-0.5 max-w-[62ch] text-xs text-ink-3">{t("body")}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="-mr-1 -mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-[10px] text-ink-3 hover:bg-surface-3"
          aria-label={t("close")}
        >
          <X size={16} strokeWidth={1.7} />
        </button>
      </div>

      {!url ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => run("create")}
          className="btn-primary mt-3"
        >
          {pending ? t("creating") : t("create")}
        </button>
      ) : (
        <>
          <div className="mt-3 flex gap-2">
            <label htmlFor={inputId} className="sr-only">
              {t("linkLabel")}
            </label>
            <input
              id={inputId}
              readOnly
              value={url}
              onFocus={(e) => e.currentTarget.select()}
              className="input h-10 min-w-0 flex-1 font-mono text-xs"
            />
            <button
              type="button"
              onClick={copy}
              className="btn-secondary h-10 shrink-0 px-3"
            >
              {copied ? (
                <Check size={15} strokeWidth={1.7} />
              ) : (
                <Copy size={15} strokeWidth={1.7} />
              )}
              {copied ? t("copied") : t("copy")}
            </button>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <a
              className="btn-secondary h-9 px-3 text-xs"
              target="_blank"
              rel="noopener noreferrer"
              href={`https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal!)}`}
            >
              {t("google")}
            </a>
            <a className="btn-secondary h-9 px-3 text-xs" href={webcal}>
              {t("apple")}
            </a>
            <a
              className="btn-secondary h-9 px-3 text-xs"
              target="_blank"
              rel="noopener noreferrer"
              href={`https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(url)}&name=${encodeURIComponent("Grvty")}`}
            >
              {t("outlook")}
            </a>
          </div>
          <p className="mt-2.5 text-xs text-ink-3">{t("privacy")}</p>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs">
            <button
              type="button"
              disabled={pending}
              onClick={() => run("rotate")}
              className="font-semibold text-lilac hover:underline"
            >
              {t("rotate")}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => run("stop")}
              className="font-semibold text-ink-3 hover:text-ink hover:underline"
            >
              {t("stop")}
            </button>
          </div>
        </>
      )}
      {error && (
        <p className="mt-2 text-xs text-danger" role="alert">
          {t("error")}
        </p>
      )}
    </div>
  );
}
