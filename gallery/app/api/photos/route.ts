import { AwsClient } from 'aws4fetch';
import { XMLParser } from 'fast-xml-parser';
import { NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const runtime = 'edge';

// ─── Helpers ────────────────────────────────────────────────────────────────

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

const xmlParser = new XMLParser({ ignoreAttributes: false, parseTagValue: true });

function encodeR2Key(key: string): string {
  return key.split('/').map(encodeURIComponent).join('/');
}

/** Extract { key, size } items from an already-parsed ListBucketResult */
function extractListItems(lr: Record<string, unknown> | undefined): Array<{ key: string; size: number }> {
  const contents = lr?.Contents;
  if (!contents) return [];
  const arr = Array.isArray(contents) ? contents : [contents];
  return arr
    .filter((c: Record<string, unknown>) => c.Key && Number(c.Size) > 0)
    .map((c: Record<string, unknown>) => ({ key: String(c.Key), size: Number(c.Size) }));
}

/** List all keys under a prefix, following ContinuationToken for >1000 objects */
async function listAllKeys(
  aws: AwsClient,
  baseUrl: URL,
  prefix?: string,
): Promise<string[]> {
  const allKeys: string[] = [];
  let continuationToken: string | undefined;

  do {
    const url = new URL(baseUrl.toString());
    url.searchParams.set('list-type', '2');
    url.searchParams.set('max-keys', '1000');
    if (prefix) url.searchParams.set('prefix', prefix);
    if (continuationToken) url.searchParams.set('continuation-token', continuationToken);

    const response = await aws.fetch(url);
    if (!response.ok) throw new Error(await response.text());

    const xml = await response.text();
    const parsed = xmlParser.parse(xml);
    const lr = parsed?.ListBucketResult;

    const items = extractListItems(lr);
    for (let i = 0; i < items.length; i++) {
      allKeys.push(items[i].key);
    }

    const isTruncated = lr?.IsTruncated === true || lr?.IsTruncated === 'true';
    continuationToken = isTruncated ? lr?.NextContinuationToken : undefined;
  } while (continuationToken);

  return allKeys;
}

// ─── GET /api/photos ─────────────────────────────────────────────────────────

export async function GET(request: Request) {
  const session = await getSessionFromRequest(request);
  if (!session) {
    return new NextResponse('Unauthorized', { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const prefix = searchParams.get('prefix') || '';

    const aws = getAwsClient();
    const { bucketName, accountId } = getR2Config();
    const baseUrl = new URL(`https://${accountId}.r2.cloudflarestorage.com/${bucketName}`);

    const allValidKeys = await listAllKeys(aws, baseUrl, prefix || undefined);

    let photos: string[];

    if (prefix) {
      photos = allValidKeys.filter((key) => key.startsWith(prefix)).sort();
    } else {
      const galleryKeys = allValidKeys.filter(
        (key) => !key.includes('album/') && !key.includes('images/thumbnails/'),
      );

      const favorites = galleryKeys.filter((key) => key.startsWith('favorites/'));
      const regular = galleryKeys.filter((key) => !key.startsWith('favorites/'));
      const favoriteFilenames = new Set(favorites.map((key) => key.split('/').pop()));

      const deduplicatedRegular = regular.filter((key) => {
        const filename = key.split('/').pop();
        return !favoriteFilenames.has(filename);
      });

      // Surface newly uploaded timestamped photos (images/17xxxxxxxxxxx_...) at the very top, newest first
      const uploadRegex = /^images\/(\d{13})_/;
      const recentUploads = deduplicatedRegular
        .filter((key) => uploadRegex.test(key))
        .sort((a, b) => b.localeCompare(a));
      const otherRegular = deduplicatedRegular
        .filter((key) => !uploadRegex.test(key))
        .sort();

      photos = [...recentUploads, ...favorites.sort(), ...otherRegular];
    }

    return NextResponse.json(
      { photos, role: session.role },
      {
        headers: {
          'Cache-Control': 'no-store',
        },
      },
    );
  } catch (e: unknown) {
    console.error('Error fetching photo list from R2:', e);
    return new NextResponse((e as Error).message, { status: 500 });
  }
}

// ─── DELETE /api/photos (Admin Only) ─────────────────────────────────────────

export async function DELETE(request: Request) {
  const session = await getSessionFromRequest(request);
  if (!session || session.role !== 'admin') {
    return new NextResponse('Forbidden: Admin access required', { status: 403 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const key = searchParams.get('key');
    if (!key) return new NextResponse('Key is required', { status: 400 });

    const aws = getAwsClient();
    const { bucketName, accountId } = getR2Config();

    const url = new URL(
      `https://${accountId}.r2.cloudflarestorage.com/${bucketName}/${encodeR2Key(key)}`,
    );
    const response = await aws.fetch(url, { method: 'DELETE' });

    if (!response.ok) throw new Error(await response.text());

    // Best-effort cleanup of matching thumbnail
    const filename = key.split('/').pop();
    if (filename) {
      const thumbUrl = new URL(
        `https://${accountId}.r2.cloudflarestorage.com/${bucketName}/${encodeR2Key(`images/thumbnails/${filename}`)}`,
      );
      aws.fetch(thumbUrl, { method: 'DELETE' }).catch(() => {});
    }

    return NextResponse.json({ success: true, message: 'Photo deleted successfully' });
  } catch (e: unknown) {
    console.error('Error deleting photo from R2:', e);
    return new NextResponse((e as Error).message, { status: 500 });
  }
}

// ─── POST /api/photos (Admin Only: Favorite) ─────────────────────────────────

export async function POST(request: Request) {
  const session = await getSessionFromRequest(request);
  if (!session || session.role !== 'admin') {
    return new NextResponse('Forbidden: Admin access required', { status: 403 });
  }

  try {
    const { key, action } = await request.json();
    if (!key || action !== 'favorite') {
      return new NextResponse('Invalid request', { status: 400 });
    }

    const aws = getAwsClient();
    const { bucketName, accountId } = getR2Config();

    const filename = key.split('/').pop();
    const destinationKey = `favorites/${filename}`;

    const url = new URL(
      `https://${accountId}.r2.cloudflarestorage.com/${bucketName}/${encodeR2Key(destinationKey)}`,
    );
    const copySource = `/${bucketName}/${encodeR2Key(key)}`;

    const response = await aws.fetch(url, {
      method: 'PUT',
      headers: { 'x-amz-copy-source': copySource },
    });

    if (!response.ok) throw new Error(await response.text());

    return NextResponse.json({ success: true, message: 'Photo favorited successfully', key: destinationKey });
  } catch (e: unknown) {
    console.error('Error favoriting photo in R2:', e);
    return new NextResponse((e as Error).message, { status: 500 });
  }
}

// ─── PUT /api/photos (Admin Only: Upload / Add Photo + Thumbnail) ────────────

export async function PUT(request: Request) {
  const session = await getSessionFromRequest(request);
  if (!session || session.role !== 'admin') {
    return new NextResponse('Forbidden: Admin access required', { status: 403 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const thumbnail = formData.get('thumbnail');
    const folderRaw = String(formData.get('folder') || 'images').replace(/^\/+|\/+$/g, '');

    if (!(file instanceof File)) {
      return new NextResponse('Image file is required', { status: 400 });
    }
    if (!file.type.startsWith('image/')) {
      return new NextResponse('Only image files are allowed', { status: 400 });
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const uniqueFilename = `${Date.now()}_${safeName}`;
    const destinationKey = `${folderRaw}/${uniqueFilename}`;

    const aws = getAwsClient();
    const { bucketName, accountId } = getR2Config();
    const mainUrl = new URL(
      `https://${accountId}.r2.cloudflarestorage.com/${bucketName}/${encodeR2Key(destinationKey)}`,
    );

    const uploads: Array<Promise<Response>> = [
      file.arrayBuffer().then((bytes) =>
        aws.fetch(mainUrl, {
          method: 'PUT',
          headers: {
            'Content-Type': file.type || 'image/webp',
            'Cache-Control': 'public, max-age=31536000, immutable',
          },
          body: bytes,
        }),
      ),
    ];

    let thumbnailKey: string | null = null;
    if (thumbnail instanceof File && thumbnail.type.startsWith('image/')) {
      thumbnailKey = `images/thumbnails/${uniqueFilename}`;
      const thumbUrl = new URL(
        `https://${accountId}.r2.cloudflarestorage.com/${bucketName}/${encodeR2Key(thumbnailKey)}`,
      );
      uploads.push(
        thumbnail.arrayBuffer().then((bytes) =>
          aws.fetch(thumbUrl, {
            method: 'PUT',
            headers: {
              'Content-Type': thumbnail.type || 'image/webp',
              'Cache-Control': 'public, max-age=31536000, immutable',
            },
            body: bytes,
          }),
        ),
      );
    }

    const results = await Promise.all(uploads);
    if (!results[0].ok) throw new Error(await results[0].text());

    return NextResponse.json({
      success: true,
      key: destinationKey,
      thumbnailKey,
      message: 'Photo uploaded and optimized successfully',
    });
  } catch (e: unknown) {
    console.error('Error uploading photo to R2:', e);
    return new NextResponse((e as Error).message, { status: 500 });
  }
}
