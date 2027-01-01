import path from "path";

export function getEnv() {
  const isProd = process.env.NODE_ENV === "production";
  const sessionSecret =
    process.env.SESSION_SECRET ||
    (isProd ? "" : "printease-dev-session-secret-change-in-production-32");
  const fileSigningSecret =
    process.env.FILE_SIGNING_SECRET ||
    (isProd ? "" : "printease-dev-file-signing-secret-change-in-prod-32");
  const qrSigningSecret =
    process.env.QR_SIGNING_SECRET ||
    (isProd ? "" : "printease-dev-qr-signing-secret-change-in-prod-32");

  if (isProd && (!sessionSecret || !fileSigningSecret || !qrSigningSecret)) {
    throw new Error("Critical signing secrets must be set in production.");
  }

  return {
    appUrl: process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
    isProd,
    sessionSecret,
    fileSigningSecret,
    qrSigningSecret,
    razorpayKeyId: process.env.RAZORPAY_KEY_ID || "",
    razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || "",
    razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || "",
    whatsappApiVersion: process.env.WHATSAPP_API_VERSION || "v21.0",
    whatsappPhoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || "",
    whatsappAccessToken: process.env.WHATSAPP_ACCESS_TOKEN || "",
    whatsappVerifyToken: process.env.WHATSAPP_VERIFY_TOKEN || "printease-whatsapp-verify-token",
    whatsappAppSecret: process.env.WHATSAPP_APP_SECRET || "",
    storageProvider: (process.env.STORAGE_PROVIDER || "local") as "local" | "s3",
    localStorageDir: path.resolve(process.cwd(), process.env.LOCAL_STORAGE_DIR || "./storage/private"),
    maxUploadBytes: Number(process.env.MAX_UPLOAD_FILE_SIZE_MB || "25") * 1024 * 1024,
    tempUploadTtlHours: Number(process.env.TEMP_UPLOAD_TTL_HOURS || "24"),
    s3Bucket: process.env.S3_BUCKET || "",
    s3Region: process.env.S3_REGION || "ap-south-1",
    s3Endpoint: process.env.S3_ENDPOINT || "",
    s3AccessKeyId: process.env.S3_ACCESS_KEY_ID || "",
    s3SecretAccessKey: process.env.S3_SECRET_ACCESS_KEY || "",
    cronSecret: process.env.CRON_SECRET || "printease-dev-cron-secret",
  };
}
