import { describe, expect, it } from 'vitest';
import { getSessionCookieOptions } from '../../src/modules/auth/session-cookie.js';

describe('session cookie options', () => {
  it('uses the same security attributes for setting and clearing the session', () => {
    expect(getSessionCookieOptions(true)).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
    });
  });

  it('supports the development secure-cookie configuration', () => {
    expect(getSessionCookieOptions(false)).toEqual({
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      path: '/',
    });
  });
});
