import * as Minio from "minio";

const globalForMinio = globalThis as unknown as { minio: Minio.Client };

export const minioClient =
  globalForMinio.minio ??
  new Minio.Client({
    endPoint: process.env.MINIO_ENDPOINT ?? "localhost",
    port: parseInt(process.env.MINIO_PORT ?? "9000"),
    useSSL: false,
    accessKey: process.env.MINIO_ACCESS_KEY ?? "minioadmin",
    secretKey: process.env.MINIO_SECRET_KEY ?? "minioadmin",
  });

if (process.env.NODE_ENV !== "production") globalForMinio.minio = minioClient;

const BUCKET = process.env.MINIO_BUCKET ?? "claims";

export async function ensureBucket() {
  const exists = await minioClient.bucketExists(BUCKET);
  if (!exists) {
    await minioClient.makeBucket(BUCKET);
  }
}

export async function uploadFile(
  buffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<string> {
  await ensureBucket();
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const key = `${Date.now()}-${safeName}`;
  await minioClient.putObject(BUCKET, key, buffer, buffer.length, {
    "Content-Type": mimeType,
  });
  return `http://${process.env.MINIO_ENDPOINT ?? "localhost"}:${process.env.MINIO_PORT ?? "9000"}/${BUCKET}/${key}`;
}

/**
 * Download a file from MinIO using the SDK directly.
 * Parses the object key from the stored file URL.
 * This avoids needing a public bucket policy.
 */
export async function downloadFile(fileUrl: string): Promise<{ buffer: Buffer; mimeType: string }> {
  // URL format: http://<endpoint>:<port>/<bucket>/<key>
  const key = fileUrl.split(`/${BUCKET}/`)[1];
  if (!key) throw new Error(`Cannot parse object key from URL: ${fileUrl}`);

  const stat = await minioClient.statObject(BUCKET, key);
  const mimeType = (stat.metaData?.["content-type"] as string) ?? "application/octet-stream";

  const stream = await minioClient.getObject(BUCKET, key);

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    stream.on("data", (chunk: Buffer) => chunks.push(chunk));
    stream.on("end", () => resolve({ buffer: Buffer.concat(chunks), mimeType }));
    stream.on("error", reject);
  });
}
