export const env = {
  appUrl: process.env.APP_URL ?? "http://localhost:3000",
  adminEmails: (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
  aiModel: process.env.AI_MODEL ?? "claude-opus-5-5",
  aiEnabled: Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN),
  emailFrom: process.env.EMAIL_FROM ?? "Grvty <no-reply@grvty.local>",
  emailServer: process.env.EMAIL_SERVER ?? "smtp://localhost:1025",
  cronSecret: process.env.CRON_SECRET ?? "",
  googleEnabled: Boolean(process.env.AUTH_GOOGLE_ID),
  microsoftEnabled: Boolean(process.env.AUTH_MICROSOFT_ENTRA_ID_ID),
};
