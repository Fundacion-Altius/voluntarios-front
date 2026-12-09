import { type NextRequest, NextResponse } from 'next/server';
import { copyUpstreamCookies } from '@/lib/copyUpstreamCookies';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export async function POST(request: NextRequest) {
  const body = await request.json();
  const csrfToken = request.headers.get('x-csrf-token') || request.cookies.get('csrf_token')?.value || '';

  const tenantHost =
    request.headers.get('x-forwarded-host') || request.headers.get('host') || '';

  const res = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
      'X-Forwarded-Host': tenantHost,
      // Vercel overwrites x-forwarded-host on the API project; keep tenant host here.
      'X-Original-Host': tenantHost,
    },
    body: JSON.stringify(body),
    credentials: 'include',
  });

  const data = await res.json();
  const response = NextResponse.json(data, { status: res.status });
  copyUpstreamCookies(res, response);
  return response;
}
