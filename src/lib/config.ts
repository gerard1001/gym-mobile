/** Set in .env (copy .env.example). A phone can't reach localhost: use the computer's LAN IP. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000/api').replace(/\/+$/, '');

/** Give up on a request after this long (slow networks), so the user sees an error and can retry. */
export const REQUEST_TIMEOUT_MS = 20_000;
