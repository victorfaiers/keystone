/**
 * Keystone server used by the Android app when this device has no saved server address.
 * Change this line (or set KEYSTONE_MOBILE_SERVER_URL when building the Android app) to use
 * another server. This is the only place the default server address lives.
 */
export const DEFAULT_SERVER_URL = 'http://192.168.1.118:3001';

/** Old default server addresses. A saved copy of one is replaced by DEFAULT_SERVER_URL. */
export const LEGACY_SERVER_URLS = ['http://192.168.1.18:3001'];

/** GitHub repository whose latest release supplies the Android app update. */
export const GITHUB_REPO = 'victorfaiers/keystone';
