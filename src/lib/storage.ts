import { promises as fs } from "node:fs";
import path from "node:path";
import { GetObjectCommand, PutObjectCommand, DeleteObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { randomToken } from "./crypto";
import { db } from "./db";

const driver = process.env.STORAGE_DRIVER === "s3" ? "s3" : process.env.STORAGE_DRIVER === "db" ? "db" : "local";
const localRoot = path.resolve(process.cwd(), "uploads");

let s3: S3Client | null = null;
function s3Client() {
  if (!s3)
    s3 = new S3Client({
      region: process.env.S3_REGION ?? "eu-central-1",
      endpoint: process.env.S3_ENDPOINT || undefined,
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
      credentials: process.env.S3_ACCESS_KEY_ID
        ? { accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "" }
        : undefined,
    });
  return s3;
}
const bucket = () => process.env.S3_BUCKET ?? "grvty";

export const ALLOWED_UPLOADS: Record<string, string> = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "image/png": "png",
  "image/jpeg": "jpg",
};
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export async function storeFile(ownerId: string, file: File, purpose: string) {
  if (!ALLOWED_UPLOADS[file.type]) throw new Error("Unsupported file type");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("File too large (max 10 MB)");
  const data = Buffer.from(await file.arrayBuffer());
  const key = `${purpose.toLowerCase()}/${ownerId}/${randomToken(12)}.${ALLOWED_UPLOADS[file.type]}`;
  if (driver === "db") {
    // stored in the StoredFile row below
  } else if (driver === "s3") {
    await s3Client().send(
      new PutObjectCommand({
        Bucket: bucket(),
        Key: key,
        Body: data,
        ContentType: file.type,
        // Server-side encryption; set S3_SSE=none for local MinIO without a KMS.
        ...(process.env.S3_SSE === "none" ? {} : { ServerSideEncryption: "AES256" as const }),
      }),
    );
  } else {
    const p = path.join(localRoot, key);
    await fs.mkdir(path.dirname(p), { recursive: true });
    await fs.writeFile(p, data);
  }
  const record = await db.storedFile.create({
    data: {
      ownerId,
      key,
      filename: file.name.slice(0, 200),
      mimeType: file.type,
      size: file.size,
      purpose,
      ...(driver === "db" ? { data: new Uint8Array(data) } : {}),
    },
  });
  return { record, data };
}

export async function readFile(key: string): Promise<Buffer> {
  if (driver === "db") {
    const f = await db.storedFile.findUniqueOrThrow({ where: { key }, select: { data: true } });
    return Buffer.from(f.data ?? new Uint8Array());
  }
  if (driver === "s3") {
    const res = await s3Client().send(new GetObjectCommand({ Bucket: bucket(), Key: key }));
    return Buffer.from(await res.Body!.transformToByteArray());
  }
  const p = path.join(localRoot, key);
  if (!p.startsWith(localRoot)) throw new Error("Invalid key");
  return fs.readFile(p);
}

export async function deleteFile(key: string) {
  if (driver === "db") return; // removed together with the StoredFile row
  if (driver === "s3") await s3Client().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
  else await fs.rm(path.join(localRoot, key), { force: true });
}
