import Constants from 'expo-constants';

const configured = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000/api').replace(/\/+$/, '');

/** localhost or a home/office network address: a backend running on the developer's computer. */
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/;

/**
 * In development, a backend on this computer is reached through the same address the phone used
 * to load the app from Metro. A phone can't reach "localhost", and the computer's Wi-Fi address
 * changes, so the IP in .env.local doesn't have to be kept up to date. Real servers are left alone.
 */
function resolveApiUrl(): string {
  if (!__DEV__) return configured;
  const metroHost = Constants.expoConfig?.hostUri?.split(':')[0];
  // Through a tunnel (npm run start:tunnel) Metro's host is public, the backend's port isn't.
  if (!metroHost || !LOCAL_HOST.test(metroHost)) return configured;
  try {
    const url = new URL(configured);
    if (!LOCAL_HOST.test(url.hostname) || url.hostname === metroHost) return configured;
    return configured.replace(url.hostname, metroHost);
  } catch {
    return configured;
  }
}

/** Set in .env.local (copy .env.example), e.g. http://localhost:4000/api for a backend on this computer. */
export const API_URL = resolveApiUrl();

/** Give up on a request after this long (slow networks), so the user sees an error and can retry. */
export const REQUEST_TIMEOUT_MS = 20_000;
