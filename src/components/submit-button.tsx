"use client";
import { useRef } from "react";
import { useFormStatus } from "react-dom";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

/**
 * Form submit button. With `confirm`, a design-system dialog (never the browser's
 * confirm()) shows a summary before the action is submitted.
 */
export function SubmitButton({
  children,
  pendingLabel,
  className = "btn-primary",
  name,
  value,
  confirm,
  confirmTitle,
  confirmLabel,
  danger,
}: {
  children: ReactNode;
  pendingLabel?: ReactNode;
  className?: string;
  name?: string;
  value?: string;
  confirm?: string;
  confirmTitle?: string;
  confirmLabel?: string;
  /** Confirm button in the dialog uses the danger style. */
  danger?: boolean;
}) {
  const { pending } = useFormStatus();
  const t = useTranslations("ds");
  const button = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const confirmed = useRef(false);

  return (
    <>
      <button
        ref={button}
        type="submit"
        name={name}
        value={value}
        disabled={pending}
        className={className}
        onClick={(e) => {
          if (confirm && !confirmed.current) {
            e.preventDefault();
            dialog.current?.showModal();
          }
          confirmed.current = false;
        }}
      >
        {pending ? (pendingLabel ?? t("working")) : children}
      </button>
      {confirm && (
        <dialog
          ref={dialog}
          className="m-auto w-[min(440px,calc(100vw-32px))] rounded-[18px] border border-line-2 bg-surface-2 p-0 text-ink-2 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.8)] backdrop:bg-space/70 backdrop:backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === dialog.current) dialog.current?.close();
          }}
        >
          <div className="p-5">
            <h2 className="text-base font-bold text-ink">{confirmTitle ?? t("confirmTitle")}</h2>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-3">{confirm}</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => dialog.current?.close()}>
                {t("cancel")}
              </button>
              <button
                type="button"
                className={danger || className.includes("danger") ? "btn-danger" : "btn-primary"}
                autoFocus
                onClick={() => {
                  confirmed.current = true;
                  dialog.current?.close();
                  const form = button.current?.form;
                  if (form && button.current) form.requestSubmit(button.current);
                }}
              >
                {confirmLabel ?? (typeof children === "string" ? children : t("confirm"))}
              </button>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
