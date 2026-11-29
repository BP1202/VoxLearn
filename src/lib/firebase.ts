import {
  initializeApp,
  getApps,
  getApp,
  type FirebaseApp,
  type FirebaseOptions,
} from 'firebase/app';
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  CustomProvider,
  type AppCheck,
} from 'firebase/app-check';

/**
 * Required Firebase Web App configuration environment variable keys.
 */
export const REQUIRED_FIREBASE_ENV_VARS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

export type RequiredFirebaseEnvKey = typeof REQUIRED_FIREBASE_ENV_VARS[number];

/**
 * Returns any missing or empty required Firebase environment variables.
 * Never exposes or logs the actual values of environment variables.
 */
export function getMissingFirebaseEnvVars(): RequiredFirebaseEnvKey[] {
  return REQUIRED_FIREBASE_ENV_VARS.filter((key) => {
    const val = import.meta.env[key];
    return !val || typeof val !== 'string' || val.trim() === '';
  });
}

/**
 * Checks if all required Firebase configuration environment variables are present.
 */
export function isFirebaseConfigured(): boolean {
  return getMissingFirebaseEnvVars().length === 0;
}

/**
 * Validates that all required environment variables are set.
 * Throws a descriptive configuration error without leaking any credential values.
 */
export function validateFirebaseConfig(): void {
  const missing = getMissingFirebaseEnvVars();
  if (missing.length > 0) {
    throw new Error(
      `[Firebase Configuration Error] Missing required Firebase configuration in .env.local: ${missing.join(
        ', '
      )}. Please fill in your Firebase Web App configuration values.`
    );
  }
}

const firebaseConfig: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Diagnostic warning on load if configuration is incomplete
const missingEnv = getMissingFirebaseEnvVars();
if (missingEnv.length > 0) {
  console.warn(
    `[VoxLearn] Firebase configuration incomplete. Missing variables: ${missingEnv.join(
      ', '
    )}. Add them to .env.local.`
  );
}

/**
 * Initialized Firebase application instance.
 * Guaranteed to initialize exactly once.
 */
export const app: FirebaseApp = getApps().length > 0
  ? getApp()
  : initializeApp(firebaseConfig);

/**
 * Initializes Firebase App Check with safe environment separation.
 *
 * - In Development (import.meta.env.DEV):
 *   Sets `self.FIREBASE_APPCHECK_DEBUG_TOKEN = true` before initializeAppCheck so the Firebase SDK
 *   automatically generates and logs a debug token to the browser console. This token is then
 *   registered in the Firebase Console under App Check > Apps > Manage debug tokens.
 *   Tokens are never hardcoded or committed to source control.
 *
 * - In Production (import.meta.env.PROD):
 *   Debug mode is strictly disabled. App Check requires a valid reCAPTCHA Enterprise
 *   site key configured via `VITE_FIREBASE_APPCHECK_SITE_KEY`. If not configured,
 *   a warning is logged and production App Check remains pending.
 */
function initAppCheck(firebaseApp: FirebaseApp): AppCheck | null {
  if (typeof window === 'undefined' && typeof self === 'undefined') {
    return null;
  }

  // 1. DEVELOPMENT MODE: Use App Check debug provider
  if (import.meta.env.DEV) {
    // Enable debug mode before initializeAppCheck
    // Setting to true instructs SDK to auto-generate a debug token and print it to browser console
    (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string }).FIREBASE_APPCHECK_DEBUG_TOKEN = true;

    const siteKey = import.meta.env.VITE_FIREBASE_APPCHECK_SITE_KEY;
    const provider = siteKey
      ? new ReCaptchaEnterpriseProvider(siteKey)
      : new CustomProvider({
          getToken: () => Promise.reject(new Error('[App Check Debug] Active in development mode.')),
        });

    return initializeAppCheck(firebaseApp, {
      provider,
      isTokenAutoRefreshEnabled: true,
    });
  }

  // 2. PRODUCTION MODE: Strictly production attestation provider only
  const siteKey = import.meta.env.VITE_FIREBASE_APPCHECK_SITE_KEY;
  if (siteKey) {
    return initializeAppCheck(firebaseApp, {
      provider: new ReCaptchaEnterpriseProvider(siteKey),
      isTokenAutoRefreshEnabled: true,
    });
  }

  // Production reCAPTCHA Enterprise key not yet provided
  console.warn(
    '[VoxLearn] Production App Check setup remains pending: VITE_FIREBASE_APPCHECK_SITE_KEY is not configured. ' +
    'Do not deploy to production with App Check enforcement until a reCAPTCHA Enterprise site key is registered.'
  );
  return null;
}

/**
 * Initialized App Check instance, guaranteed to initialize before any downstream Firebase requests.
 */
export const appCheck: AppCheck | null = initAppCheck(app);

export default app;
