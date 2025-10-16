
import { FirebaseApp, getApps, initializeApp, getApp } from 'firebase/app';
import { firebaseConfig } from './config';

// This is the recommended pattern for initializing Firebase in Next.js.
// It ensures that we only initialize the app once, which is crucial to avoid errors.
export function initializeFirebase(): FirebaseApp {
  if (getApps().length > 0) {
    return getApp();
  }
  return initializeApp(firebaseConfig);
}

export * from './provider';
export * from './client-provider';
export * from './auth/use-user';
