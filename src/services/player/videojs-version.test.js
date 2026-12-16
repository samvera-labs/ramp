import { getVideoJSVersion } from './videojs-version.js';

describe('getVideoJSVersion', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/');
  });

  test('defaults to v8 without "player" param', () => {
    expect(getVideoJSVersion('')).toBe('v8');
    expect(getVideoJSVersion('?manifest=a.json')).toBe('v8');
  });

  test('returns the allowed version from "?player"=', () => {
    expect(getVideoJSVersion('?player=v8')).toBe('v8');
    expect(getVideoJSVersion('?player=v10')).toBe('v10');
  });

  test('falls back to v8 for invalid values', () => {
    expect(getVideoJSVersion('?player=V10')).toBe('v8');
    expect(getVideoJSVersion('?player=v10%3Cscript%3E')).toBe('v8');
    expect(getVideoJSVersion('?player=')).toBe('v8');
  });

  test('reads the current page URL by default', () => {
    window.history.replaceState(null, '', '/?player=v10');
    expect(getVideoJSVersion()).toBe('v10');
  });

  test('returns v8 when the build gate is off', () => {
    global.__RAMP_V10__ = false;
    expect(getVideoJSVersion('?player=v10')).toBe('v8');
  });
});
