
"use client";

import {
  FirebaseProvider,
  initializeFirebase,
} from ".";

interface IFirebaseClientProvider {
  children: React.ReactNode;
}

export function FirebaseClientProvider({ children }: IFirebaseClientProvider) {
  // This ensures that Firebase is initialized only once on the client.
  const { app, auth, firestore } = initializeFirebase();

  return (
    <FirebaseProvider app={app} auth={auth} firestore={firestore}>
      {children}
    </FirebaseProvider>
  );
}
