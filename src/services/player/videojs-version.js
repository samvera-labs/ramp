export const VIDEOJS_VERSIONS = ['v8', 'v10'];
export const DEFAULT_VIDEOJS_VERSION = 'v8';

/**
 * Get the selected VideoJS version from the URL query string 'player'
 * @param {String} search URL query string
 * @returns {String} 'v8' or 'v10'
 */
export function getVideoJSVersion(search = globalThis?.location?.search ?? '') {
  if (!__RAMP_V10__) return DEFAULT_VIDEOJS_VERSION;
  const requested = new URLSearchParams(search).get('player');
  return VIDEOJS_VERSIONS.includes(requested) ? requested : DEFAULT_VIDEOJS_VERSION;
}
