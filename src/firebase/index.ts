
import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { Auth, getAuth } from 'firebase/auth';
import { Firestore, getFirestore } from 'firebase/firestore';
import { firebaseConfig } from './config';

// Shared (module-level) variables to ensure a single instance.
let app: FirebaseApp;
let auth: Auth;
let firestore: Firestore;

// This is the core of the singleton pattern.
// It ensures that Firebase is initialized only once.
export function initializeFirebase() {
  if (!app) {
    if (getApps().length > 0) {
        app = getApp();
    } else {
        app = initializeApp(firebaseConfig);
    }
    auth = getAuth(app);
    firestore = getFirestore(app);
  }
  return { app, auth, firestore };
}

export * from './provider';
export * from './client-provider';
export * from './auth/use-user';
