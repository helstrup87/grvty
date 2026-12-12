"use client";
import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ClipboardPaste, PenLine, Upload } from "lucide-react";
import { pasteCv, uploadCv } from "@/app/(app)/onboarding/actions";
import { cn } from "@/components/ui";

const ACCEPT =
  ".pdf,.docx,.zip,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/zip,application/x-zip-compressed";

/** Vises, mens serveren læser CV'et. Ingen opdigtede tællere: kun hvad der sker, og hvor længe det har taget. */
function Working() {
  const { pending } = useFormStatus();
  const t = useTranslations("onboarding.start.working");
  const [s, setS] = useState(0);
  useEffect(() => {
    if (!pending) return;
    const started = Date.now();
    const id = setInterval(() => setS(Math.round((Date.now() - started) / 1000)), 1000);
    return () => {
      clearInterval(id);
      setS(0);
    };
  }, [pending]);
  if (!pending) return null;
  return (
    <div role="status" aria-live="polite" className="fixed inset-0 z-50 grid place-items-center bg-space/85 p-6 backdrop-blur-sm">
      <div className="card w-full max-w-md text-center">
        <span className="mx-auto mb-4 block h-9 w-9 animate-spin rounded-full border-2 border-cyan/25 border-t-cyan" aria-hidden />
        <h2 className="text-lg font-bold">{t("title")}</h2>
        <p className="mt-1 text-sm text-ink-3">{t("body")}</p>
        <p className="mt-3 text-[12.5px] text-ink-4">{t("what")}</p>
        <p className="num mt-4 text-sm text-ink-2">{t("elapsed", { s })}</p>
      </div>
    </div>
  );
}

export function CvStart({ pasteOpen = false, compact = false }: { pasteOpen?: boolean; compact?: boolean }) {
  const t = useTranslations("onboarding.start");
  const form = useRef<HTMLFormElement>(null);
  const [over, setOver] = useState(false);
  const [paste, setPaste] = useState(pasteOpen);

  const drop = (
    <form ref={form} action={uploadCv} className="contents">
      <Working />
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={() => setOver(false)}
        className={cn(
          "relative flex flex-col items-start rounded-2xl border-[1.5px] border-dashed p-5 transition",
          over ? "border-cyan bg-cyan/10" : "border-lilac/50 bg-violet/[0.06] hover:border-lilac",
        )}
      >
        <Upload size={22} className="text-lilac" aria-hidden />
        <b className="mt-2.5 text-[15px] text-ink">{compact ? t("again") : t("upload.title")}</b>
        <span className="mt-1 text-[13px] text-ink-3">{t("upload.body")}</span>
        <span className="mt-0.5 text-[12px] text-ink-4">{t("upload.formats")}</span>
        <span className="btn-primary mt-4 h-10 px-5 text-[13px]">{t("upload.button")}</span>
        {/* Hele feltet er drop-zone: filinputtet dækker det, og valget sender formularen af sted */}
        <input
          type="file"
          name="cv"
          accept={ACCEPT}
          required
          aria-label={t("upload.button")}
          onChange={(e) => e.currentTarget.files?.length && form.current?.requestSubmit()}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </label>
    </form>
  );

  if (compact) return drop;

  return (
    <div>
      <div className="grid gap-3.5 lg:grid-cols-[1.4fr_1fr_1fr]">
        <div className="flex flex-col gap-3">
          {drop}
          <div className="rounded-xl border border-line bg-surface p-3.5 text-[12.5px] text-ink-2">
            <div className="mb-1 font-bold text-ink">{t("linkedin.title")}</div>
            <ol className="list-decimal space-y-0.5 pl-[18px] leading-relaxed">
              <li>{t("linkedin.s1")}</li>
              <li>
                {t.rich("linkedin.s2", {
                  k: (chunks) => <kbd className="rounded-md border border-line-2 bg-surface-3 px-1.5 text-[11.5px] font-semibold text-ink">{chunks}</kbd>,
                })}
              </li>
              <li>{t("linkedin.s3")}</li>
            </ol>
            <p className="mt-1.5 text-[12px] text-ink-4">{t("linkedin.zip")}</p>
          </div>
        </div>

        <div className="flex flex-col items-start rounded-2xl border border-line-2 bg-surface p-5 text-[13px] text-ink-3">
          <ClipboardPaste size={22} className="text-lilac" aria-hidden />
          <b className="mt-2.5 text-[15px] text-ink">{t("paste.title")}</b>
          <span className="mt-1">{t("paste.body")}</span>
          {!paste && (
            <button type="button" onClick={() => setPaste(true)} className="btn-secondary mt-4 h-10 text-[13px]">
              {t("paste.button")}
            </button>
          )}
        </div>

        <div className="flex flex-col items-start rounded-2xl border border-line-2 bg-surface p-5 text-[13px] text-ink-3">
          <PenLine size={22} className="text-lilac" aria-hidden />
          <b className="mt-2.5 text-[15px] text-ink">{t("scratch.title")}</b>
          <span className="mt-1">{t("scratch.body")}</span>
          <Link href="/onboarding?step=cv" className="btn-secondary mt-4 h-10 text-[13px]">
            {t("scratch.button")}
          </Link>
        </div>
      </div>

      {paste && (
        <form action={pasteCv} className="card mt-4">
          <Working />
          <label className="label" htmlFor="cv-paste">
            {t("paste.title")}
          </label>
          <textarea id="cv-paste" name="text" rows={10} required minLength={80} maxLength={60000} autoFocus className="input h-auto py-2.5" placeholder={t("paste.placeholder")} />
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn-primary">{t("paste.submit")}</button>
            <button type="button" onClick={() => setPaste(false)} className="btn-ghost">
              {t("paste.cancel")}
            </button>
          </div>
        </form>
      )}

      <p className="mt-4 text-[12px] text-ink-4">{t("privacy")}</p>
    </div>
  );
}
