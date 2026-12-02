import nodemailer from "nodemailer";
import { env } from "./env";

let transporter: nodemailer.Transporter | null = null;

function transport() {
  if (!transporter)
    transporter =
      env.emailServer === "console"
        ? nodemailer.createTransport({ jsonTransport: true })
        : nodemailer.createTransport(env.emailServer);
  return transporter;
}

export function emailLayout(title: string, bodyHtml: string, cta?: { label: string; url: string }) {
  const button = cta
    ? `<p style="margin:28px 0"><a href="${cta.url}" style="background:linear-gradient(100deg,#6E3BFF,#4FE3FF);color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600;display:inline-block">${cta.label}</a></p>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#020207;font-family:Inter,Arial,sans-serif;color:#DADDF0">
  <div style="max-width:560px;margin:0 auto;padding:32px 24px">
    <div style="font-family:'Plus Jakarta Sans',Inter,Arial,sans-serif;font-size:26px;font-weight:700;color:#fff;letter-spacing:-0.02em">grvty</div>
    <div style="background:#120C2B;border:1px solid rgba(255,255,255,.1);border-radius:16px;padding:28px;margin-top:20px">
      <h1 style="color:#fff;font-size:20px;margin:0 0 12px">${title}</h1>
      <div style="font-size:15px;line-height:1.6">${bodyHtml}</div>
      ${button}
    </div>
    <p style="font-size:12px;color:rgba(218,221,240,.5);margin-top:20px">Grvty · Work freely. Create together. Share the value.</p>
  </div></body></html>`;
}

export async function sendEmail(to: string, subject: string, html: string, text?: string) {
  try {
    const info = await transport().sendMail({ from: env.emailFrom, to, subject, html, text: text ?? html.replace(/<[^>]+>/g, " ") });
    if (env.emailServer === "console") console.log(`[email] to=${to} subject="${subject}"\n${text ?? ""}`, info.messageId);
    return true;
  } catch (err) {
    console.error("[email] failed to send", subject, err);
    return false;
  }
}
