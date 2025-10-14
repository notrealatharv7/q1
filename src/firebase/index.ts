import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { Auth } from 'firebase/auth';
import { Firestore } from 'firebase/firestore';
import { firebaseConfig } from './config';

export function initializeFirebase(): {
  app: FirebaseApp;
} {
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  return { app };
}

export * from './provider';
export * from './client-provider';
export * from './auth/use-user';
