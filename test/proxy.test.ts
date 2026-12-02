import { describe, expect, it } from 'vitest';
import { passwordOk } from '@/proxy';

const basic = (user: string, pass: string) => `Basic ${btoa(`${user}:${pass}`)}`;

describe('APP_PASSWORD', () => {
  it('lets everyone in when no password is set', () => {
    expect(passwordOk(null, '')).toBe(true);
  });
  it('asks for the password when one is set', () => {
    expect(passwordOk(null, 's3cret')).toBe(false);
    expect(passwordOk(basic('me', 'wrong'), 's3cret')).toBe(false);
    expect(passwordOk(basic('anyone', 's3cret'), 's3cret')).toBe(true);
    expect(passwordOk(basic('', 'pa:ss'), 'pa:ss')).toBe(true);
    expect(passwordOk('Basic !!!', 's3cret')).toBe(false);
  });
});
