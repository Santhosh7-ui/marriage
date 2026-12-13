import { AwsClient } from 'aws4fetch';
import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';

export const runtime = 'edge';

function getAwsClient(): AwsClient {
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  if (!accessKeyId || !secretAccessKey) {
    throw new Error('R2 credentials (R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY) are not configured');
  }
  return new AwsClient({ accessKeyId, secretAccessKey, service: 's3', region: 'auto' });
}

function getR2Config(): { bucketName: string; accountId: string } {
  const accountId = process.env.R2_ACCOUNT_ID;
  if (!accountId) throw new Error('R2_ACCOUNT_ID is not configured');
  const bucketName = process.env.R2_BUCKET_NAME || 'wedding-photos';
  return { bucketName, accountId };
}

export async function GET(request: NextRequest) {
  // Require a valid signed guest or admin session before serving any private photo
  const session = await getSessionFromRequest(request);
  if (!session) {
    return new NextResponse('Unauthorized', { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const originalKey = searchParams.get('key');
  const isThumb = searchParams.get('thumb') === 'true';
  const isDownload = searchParams.get('download') === 'true';

  if (!originalKey) return new NextResponse('Missing key', { status: 400 });

  const safeFilename = (originalKey.split('/').pop() || 'wedding-photo.jpg').replace(/["\\\r\n]/g, '_');

  // Attempt Cloudflare Edge Cache lookup (after auth verification so photos stay private)
  const edgeCache =
    typeof caches !== 'undefined' && 'default' in caches
      ? (caches as unknown as { default: Cache }).default
      : null;
  const cacheUrl = new URL(request.url);
  cacheUrl.searchParams.delete('download');
  const cacheKey = edgeCache ? new Request(cacheUrl.toString(), { method: 'GET' }) : null;

  if (edgeCache && cacheKey) {
    try {
      const cached = await edgeCache.match(cacheKey);
      if (cached) {
        const responseHeaders = new Headers(cached.headers);
        responseHeaders.set('Cache-Control', 'private, max-age=31536000, immutable');
        if (isDownload) {
          responseHeaders.set('Content-Disposition', `attachment; filename="${safeFilename}"`);
        }
        const ifNoneMatch = request.headers.get('if-none-match');
        const cachedEtag = cached.headers.get('etag');
        if (!isDownload && ifNoneMatch && cachedEtag && ifNoneMatch === cachedEtag) {
          return new NextResponse(null, { status: 304, headers: responseHeaders });
        }
        return new NextResponse(cached.body, {
          status: cached.status,
          headers: responseHeaders,
        });
      }
    } catch {
      // Ignore cache lookup errors and fall through to R2
    }
  }

  let key = originalKey;
  if (isThumb) {
    const filename = originalKey.split('/').pop();
    key = `images/thumbnails/${filename}`;
  }

  try {
    const aws = getAwsClient();
    const { bucketName, accountId } = getR2Config();

    const fetchFromR2 = async (targetKey: string) => {
      const encodedKey = targetKey.split('/').map(encodeURIComponent).join('/');
      const url = new URL(
        `https://${accountId}.r2.cloudflarestorage.com/${bucketName}/${encodedKey}`,
      );
      return await aws.fetch(url);
    };

    let response = await fetchFromR2(key);

    // If thumbnail doesn't exist, gracefully fallback to the original image
    if (!response.ok && isThumb) {
      response = await fetchFromR2(originalKey);
    }

    if (!response.ok) {
      throw new Error(`Failed to fetch image: ${response.statusText}`);
    }

    const baseHeaders = new Headers({
      'Content-Type': response.headers.get('content-type') || 'image/jpeg',
      'Cache-Control': 'private, max-age=31536000, immutable',
    });

    const etag = response.headers.get('etag');
    if (etag) {
      baseHeaders.set('ETag', etag);
      if (!isDownload && request.headers.get('if-none-match') === etag) {
        return new NextResponse(null, { status: 304, headers: baseHeaders });
      }
    }

    const contentLength = response.headers.get('content-length');
    if (contentLength) {
      baseHeaders.set('Content-Length', contentLength);
    }

    const clientHeaders = new Headers(baseHeaders);
    if (isDownload) {
      clientHeaders.set('Content-Disposition', `attachment; filename="${safeFilename}"`);
    }

    if (edgeCache && cacheKey && response.body) {
      const [clientStream, cacheStream] = response.body.tee();
      const cacheHeaders = new Headers(baseHeaders);
      cacheHeaders.set('Cache-Control', 'public, max-age=31536000, immutable');
      const responseToCache = new Response(cacheStream, { status: 200, headers: cacheHeaders });
      edgeCache.put(cacheKey, responseToCache).catch(() => {});
      return new NextResponse(clientStream, { headers: clientHeaders });
    }

    return new NextResponse(response.body, { headers: clientHeaders });
  } catch (e: unknown) {
    console.error('Error fetching image from R2:', e);
    return new NextResponse((e as Error).message, { status: 500 });
  }
}
