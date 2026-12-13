import { NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';

export const runtime = 'edge';

export async function GET(request: Request) {
  const session = await getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ authenticated: false, role: null }, { status: 401 });
  }
  return NextResponse.json(
    { authenticated: true, role: session.role },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
