import { NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, signSessionToken, type UserRole } from '@/lib/auth';

export const runtime = 'edge';

export async function POST(request: Request) {
  try {
    const { password } = await request.json();
    const guestPassword = process.env.GUEST_PASSWORD;
    const adminPassword = process.env.ADMIN_PASSWORD;

    let role: UserRole | null = null;
    if (adminPassword && password === adminPassword) {
      role = 'admin';
    } else if (guestPassword && password === guestPassword) {
      role = 'guest';
    }

    if (role) {
      const token = await signSessionToken(role);
      const response = NextResponse.json({ success: true, role });
      response.cookies.set({
        name: SESSION_COOKIE_NAME,
        value: token,
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production',
        maxAge: 60 * 60 * 24 * 30, // 30 days
      });
      return response;
    } else {
      return NextResponse.json({ success: false, error: 'Incorrect password' }, { status: 401 });
    }
  } catch (e: unknown) {
    console.error('Login error:', e);
    return NextResponse.json({ success: false, error: 'Server error' }, { status: 500 });
  }
}
