
'use server';
import admin from 'firebase-admin';
import { config } from 'dotenv';

// This is a server-only file.

// Explicitly load environment variables from .env.local
config();

const initializeAdminApp = () => {
  // Check if the app is already initialized to prevent re-initialization
  if (admin.apps.length > 0) {
    return admin.app();
  }

  // If not initialized, create a new app instance.
  try {
    const privateKey = process.env.FIREBASE_PRIVATE_KEY;
    if (!process.env.FIREBASE_PROJECT_ID || !process.env.FIREBASE_CLIENT_EMAIL || !privateKey) {
        throw new Error('Firebase Admin SDK service account credentials are not set in .env.local.');
    }
    
    return admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        // The private key must be formatted correctly.
        // In .env.local, it should be enclosed in quotes with `\n` for newlines.
        privateKey: privateKey.replace(/\\n/g, '\n'),
      }),
    });
  } catch (error: any) {
    console.error('Firebase Admin Initialization Error:', error.stack);
    // Throw a more specific error to help with debugging.
    throw new Error('Failed to initialize Firebase Admin SDK. Check your service account credentials in .env.local.');
  }
};

// Initialize the app before exporting the db instance.
initializeAdminApp();

// Export the firestore instance.
export const adminDb = admin.firestore();
