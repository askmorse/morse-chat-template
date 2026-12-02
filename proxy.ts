import { NextResponse, type NextRequest } from 'next/server';

// Optional: set APP_PASSWORD and the whole app asks for it (browser sign-in
// box, any username). Without it, anyone with your URL can chat on your key.

function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function passwordOk(header: string | null, password: string): boolean {
  if (!password) return true;
  if (!header || !header.startsWith('Basic ')) return false;
  let decoded = '';
  try {
    decoded = atob(header.slice(6).trim());
  } catch {
    return false;
  }
  const given = decoded.slice(decoded.indexOf(':') + 1);
  return same(given, password);
}

export function proxy(req: NextRequest) {
  const password = process.env.APP_PASSWORD || '';
  if (passwordOk(req.headers.get('authorization'), password)) return NextResponse.next();
  return new NextResponse('Password required.', {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="Morse Chat", charset="UTF-8"' },
  });
}

export const config = { matcher: '/((?!_next/static|_next/image|icon.svg).*)' };
