import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import JSZip from 'jszip';

// ====================================================================
// Cloudflare R2 Configuration & Limits
// ====================================================================

export const STORAGE_CONFIG = {
  accountId: process.env.R2_ACCOUNT_ID || '9a6026916ae328e0420e65e05caa4286',
  accessKeyId: process.env.R2_ACCESS_KEY_ID || '',
  secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || '',
  bucketName: process.env.R2_BUCKET_NAME || 'mpc-questions-papers',
  publicBaseUrl: process.env.R2_PUBLIC_BASE_URL || 'https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev',
  maxImageSizeBytes: parseInt(process.env.MAX_IMAGE_SIZE_BYTES || '10485760', 10), // 10MB
  maxPagesPerPaper: parseInt(process.env.MAX_PAGES_PER_PAPER || '12', 10),
  maxTotalUploadSizeBytes: parseInt(process.env.MAX_TOTAL_UPLOAD_SIZE_BYTES || '52428800', 10), // 50MB
  allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'],
  jpegQuality: parseInt(process.env.JPEG_QUALITY || '85', 10),
};

// Initialize S3-compatible R2 Client
function getR2Client(): S3Client {
  const endpoint = STORAGE_CONFIG.accountId
    ? `https://${STORAGE_CONFIG.accountId}.r2.cloudflarestorage.com`
    : undefined;

  return new S3Client({
    region: 'auto',
    endpoint,
    credentials: {
      accessKeyId: STORAGE_CONFIG.accessKeyId,
      secretAccessKey: STORAGE_CONFIG.secretAccessKey,
    },
  });
}

/**
 * Format deterministic storage key:
 * question-papers/{paperId}/page-01.jpg
 */
export function buildStorageKey(paperId: string, pageNumber: number): string {
  const paddedPage = String(pageNumber).padStart(2, '0');
  return `question-papers/${paperId}/page-${paddedPage}.webp`;
}

/**
 * Upload an optimized page image to Cloudflare R2 (strictly .webp)
 */
export async function uploadPageImage(
  paperId: string,
  pageNumber: number,
  imageBuffer: Uint8Array | Buffer,
  contentType = 'image/webp'
): Promise<{ storageKey: string; fileSize: number }> {
  const storageKey = buildStorageKey(paperId, pageNumber);
  const r2 = getR2Client();

  await r2.send(
    new PutObjectCommand({
      Bucket: STORAGE_CONFIG.bucketName,
      Key: storageKey,
      Body: imageBuffer,
      ContentType: contentType,
      CacheControl: 'public, max-age=31536000, immutable',
    })
  );

  return {
    storageKey,
    fileSize: imageBuffer.byteLength,
  };
}

/**
 * Resolve public or signed CDN URL for an R2 storage key
 */
export async function getImageUrl(storageKey: string, expiresInSeconds = 3600): Promise<string> {
  // If a public custom domain / R2 dev URL is configured, use direct CDN URL
  if (STORAGE_CONFIG.publicBaseUrl) {
    const base = STORAGE_CONFIG.publicBaseUrl.replace(/\/+$/, '');
    return `${base}/${storageKey}`;
  }

  // Fallback: Generate pre-signed URL using server credentials
  const r2 = getR2Client();
  const command = new GetObjectCommand({
    Bucket: STORAGE_CONFIG.bucketName,
    Key: storageKey,
  });

  return await getSignedUrl(r2, command, { expiresIn: expiresInSeconds });
}

/**
 * Delete a single image from Cloudflare R2
 */
export async function deleteImage(storageKey: string): Promise<void> {
  const r2 = getR2Client();
  await r2.send(
    new DeleteObjectCommand({
      Bucket: STORAGE_CONFIG.bucketName,
      Key: storageKey,
    })
  );
}

/**
 * Delete all images belonging to a question paper in R2
 */
export async function deletePaperImages(paperId: string): Promise<void> {
  const r2 = getR2Client();
  const prefix = `question-papers/${paperId}/`;

  // List all objects under the paper folder
  const listed = await r2.send(
    new ListObjectsV2Command({
      Bucket: STORAGE_CONFIG.bucketName,
      Prefix: prefix,
    })
  );

  if (!listed.Contents || listed.Contents.length === 0) return;

  // Bulk delete
  await r2.send(
    new DeleteObjectsCommand({
      Bucket: STORAGE_CONFIG.bucketName,
      Delete: {
        Objects: listed.Contents.map((obj) => ({ Key: obj.Key })),
      },
    })
  );
}

/**
 * Create a single ZIP archive containing all pages of a question paper in order
 */
export async function createPaperZip(
  paperTitle: string,
  images: { pageNumber: number; storageKey: string }[]
): Promise<Buffer> {
  const r2 = getR2Client();
  const zip = new JSZip();

  // Sort strictly by authoritative page number
  const sorted = [...images].sort((a, b) => a.pageNumber - b.pageNumber);

  for (const img of sorted) {
    const obj = await r2.send(
      new GetObjectCommand({
        Bucket: STORAGE_CONFIG.bucketName,
        Key: img.storageKey,
      })
    );

    if (obj.Body) {
      const bytes = await obj.Body.transformToByteArray();
      const padded = String(img.pageNumber).padStart(2, '0');
      zip.file(`page-${padded}.webp`, bytes);
    }
  }

  const zipBuffer = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  return zipBuffer;
}
