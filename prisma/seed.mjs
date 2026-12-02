/**
 * Seeds legal document drafts (v1, DA/EN) and default platform settings.
 * Idempotent – safe to run on every deploy. Run: npm run db:seed
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const KINDS = ["TERMS", "PRIVACY", "DPA", "SOW_TEMPLATE", "NDA", "COOKIES"];

async function main() {
  for (const kind of KINDS) {
    for (const locale of ["da", "en"]) {
      const exists = await db.legalDocument.findFirst({ where: { kind, locale } });
      if (exists) continue;
      const content = readFileSync(path.join(process.cwd(), "prisma", "legal", `${kind}.${locale}.md`), "utf8");
      const title = content.split("\n")[0].replace(/^#\s*/, "").trim();
      await db.legalDocument.create({ data: { kind, locale, version: 1, title, content, isDraft: true, publishedAt: new Date() } });
      console.log(`legal: ${kind}.${locale} v1`);
    }
  }
  await db.platformSetting.upsert({ where: { key: "feeRate" }, update: {}, create: { key: "feeRate", value: "0.03" } });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
