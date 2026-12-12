export function getSessionCookieOptions(secureCookies: boolean) {
  return {
    httpOnly: true,
    secure: secureCookies,
    sameSite: 'lax' as const,
    path: '/',
  };
}
