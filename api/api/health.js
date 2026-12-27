// Open  your-site.vercel.app/api/health  in the browser to see whether the PDF-link setup is working.
// It shows only yes/no answers, never any secret keys.
import { list } from '@vercel/blob';

export default async function handler(req, res) {
  const info = {
    functionsDeployed: true,
    node: process.version,
    vercelEnvironment: process.env.VERCEL_ENV || null,
    hasReadWriteToken: !!process.env.BLOB_READ_WRITE_TOKEN,
    hasStoreId: !!process.env.BLOB_STORE_ID,
    hasOidcToken: !!process.env.VERCEL_OIDC_TOKEN,
    canReachBlobStore: false,
  };
  try {
    const r = await list({ limit: 1 });
    info.canReachBlobStore = true;
    info.filesInStore = r.blobs.length;
  } catch (e) {
    info.error = String((e && e.message) || e).slice(0, 300);
  }
  res.status(info.canReachBlobStore ? 200 : 500).json(info);
}