
'use server';

import { revalidatePath } from 'next/cache';
import { nanoid } from 'nanoid';
import { FieldValue } from 'firebase-admin/firestore';
import type { SharedContent } from '@/lib/database';

// This is a placeholder for a real database implementation.
// In a real app, you would import your database client here.
const adminDb = {
  collection: (path: string) => ({
    doc: (id: string) => ({
      get: async () => ({
        exists: false,
        data: () => undefined,
      }),
      set: async (data: any) => {},
      update: async (data: any) => {},
      collection: (subPath: string) => ({
        orderBy: (field: string, order: string) => ({
          get: async () => ({ docs: [] }),
        }),
        add: async (data: any) => {},
      }),
    }),
    where: (field: string, op: string, value: any) => ({
      orderBy: (field: string, order: string) => ({
        get: async () => ({ docs: [] }),
      }),
    }),
  }),
  runTransaction: async (updateFunction: (transaction: any) => Promise<any>) => {
    // This is a mock transaction for local development.
    const mockTransaction = {
      get: async (docRef: any) => ({ exists: false, data: () => ({ points: 0 }) }),
      set: (docRef: any, data: any) => {},
      update: (docRef: any, data: any) => {},
    };
    return await updateFunction(mockTransaction);
  },
};


interface SendState {
  id?: string;
  error?: string;
}

export async function sendContent(prevState: SendState, formData: FormData): Promise<SendState> {
  const text = formData.get('text') as string;
  const file = formData.get('file') as File;
  const senderId = formData.get('senderId') as string; // Expecting UID
  const senderName = formData.get('senderName') as string;

  if (!senderId) {
    return { error: 'Authentication error: User ID is missing.' };
  }
  
  if (!text && (!file || file.size === 0)) {
    return { error: 'Please provide text, or drop a file to share.' };
  }

  try {
    let contentToStore: Omit<SharedContent, 'id'> & { createdAt: any };
    const textContent = formData.get('text') as string;
    const id = nanoid(8);
    const contentRef = adminDb.collection('content').doc(id);

    if (file && file.size > 0) {
      const buffer = await file.arrayBuffer();
      contentToStore = {
        type: 'file',
        content: Buffer.from(buffer).toString('base64'),
        filename: file.name,
        mimetype: file.type,
        senderName: senderId, // Storing UID for security rules
        displayName: senderName || 'Anonymous',
        createdAt: FieldValue.serverTimestamp(),
      };
    } else {
      contentToStore = {
        type: 'text',
        content: textContent,
        senderName: senderId, // Storing UID for security rules
        displayName: senderName || 'Anonymous',
        createdAt: FieldValue.serverTimestamp(),
      };
    }

    await contentRef.set(contentToStore);

    revalidatePath('/');
    return { id };
  } catch (e) {
    const errorMessage = e instanceof Error ? e.message : 'Failed to save content. Please try again.';
    return { error: errorMessage };
  }
}

interface ReceiveResult {
  data?: SharedContent;
  error?: string;
}

const NANOID_REGEX = /^[a-zA-Z0-9_-]{8}$/;

export async function receiveContent(id: string): Promise<ReceiveResult> {
    const trimmedId = id.trim();
    if (!trimmedId || typeof trimmedId !== 'string' || !NANOID_REGEX.test(trimmedId)) {
        return { error: 'Invalid ID format. Please enter a valid 8-character ID.' };
    }
      
    try {
        const contentRef = adminDb.collection('content').doc(trimmedId);
        const docSnap = await contentRef.get();

        if (!docSnap.exists) {
             return { error: 'Content not found or has expired.' };
        }
        
        const data = docSnap.data() as SharedContent;
        
        return { data: JSON.parse(JSON.stringify(data)) };
    } catch (e) {
        console.error(e);
        return { error: 'An unexpected error occurred while fetching the content.' };
    }
}

interface AuthResult {
    success: boolean;
    error?: string;
    userName?: string;
    userRole?: 'teacher' | 'student';
    userId?: string;
}

async function storeUser(userId: string, name: string, role: 'teacher' | 'student') {
    const userRef = adminDb.collection('users').doc(userId);
    const userSnap = await userRef.get();
    if (!userSnap.exists) {
        await userRef.set({
            name: name,
            role: role,
            points: 0,
            createdAt: FieldValue.serverTimestamp()
        });
    }
}

// This function now simulates authentication and returns a stable generated UID for students
export async function authenticateWithCode(code: string, name: string): Promise<AuthResult> {
    // In a real app, the access code would be validated against a database.
    // Here we are simply checking against a hardcoded value.
    const studentAccessCode = 'STUDENT1234'; 
    if (code.trim() === studentAccessCode) {
        // Generate a stable but non-Firebase-Auth UID for the student based on their name.
        // This is for demonstration; a real app would have a more robust user system.
        const userId = `student-${name.toLowerCase().replace(/\s+/g, '-')}`;
        await storeUser(userId, name, 'student');
        return { success: true, userName: name, userRole: 'student', userId: userId };
    } else {
        return { success: false, error: 'The code you entered is invalid.' };
    }
}

// Reward System Actions
export async function awardPoint(senderId: string): Promise<{success: boolean; newScore?: number}> {
    if (!senderId) {
        return { success: false };
    }
    
    const userRef = adminDb.collection('users').doc(senderId);

    try {
        const result = await adminDb.runTransaction(async (transaction) => {
            const userDoc = await transaction.get(userRef);
            if (!userDoc.exists) {
                // If user doesn't exist, create them with 1 point
                transaction.set(userRef, { points: 1, name: 'Unknown User', role: 'student', id: senderId }, { merge: true });
                return 1;
            }
            const newScore = (userDoc.data()?.points || 0) + 1;
            transaction.update(userRef, { points: newScore });
            return newScore;
        });

        return { success: true, newScore: result };
    } catch (error) {
        console.error("Failed to award point:", error);
        return { success: false };
    }
}

export async function getUserPoints(userId: string): Promise<{points: number}> {
     if (!userId) return { points: 0 };
    const userRef = adminDb.collection('users').doc(userId);
    const userSnap = await userRef.get();
    if (userSnap.exists) {
        return { points: userSnap.data()?.points || 0 };
    }
    return { points: 0 };
}

export interface LeaderboardUser {
    name: string;
    points: number;
    role: 'teacher' | 'student';
}

export async function getLeaderboard(): Promise<{ teachers: LeaderboardUser[], students: LeaderboardUser[] }> {
    const usersRef = adminDb.collection('users');
    
    const teacherQuery = usersRef.where('role', '==', 'teacher').orderBy('points', 'desc');
    const studentQuery = usersRef.where('role', '==', 'student').orderBy('points', 'desc');

    const [teacherSnap, studentSnap] = await Promise.all([
        teacherQuery.get(),
        studentQuery.get()
    ]);

    const teachers = teacherSnap.docs.map(doc => doc.data() as LeaderboardUser);
    const students = studentSnap.docs.map(doc => doc.data() as LeaderboardUser);

    return { teachers, students };
}

export async function joinSession(sessionId: string): Promise<{success: boolean; error?: string}> {
    const trimmedId = sessionId.trim();
    if (!trimmedId || !NANOID_REGEX.test(trimmedId)) {
        return { success: false, error: 'Invalid session code format. Please check the code and try again.' };
    }
    
    const contentRef = adminDb.collection('content').doc(trimmedId);
    const docSnap = await contentRef.get();
    if (docSnap.exists) {
        return { success: true };
    }
    return { success: false, error: 'Session not found. Please check the code and try again.' };
}

export async function getSessionState(sessionId: string, userId?: string, userName?: string): Promise<ReceiveResult> {
    if (userId && userName) {
        await storeUser(userId, userName, 'student');
    }

    try {
        const contentRef = adminDb.collection('content').doc(sessionId);
        const messagesRef = contentRef.collection('messages').orderBy('timestamp', 'asc');

        const [docSnap, messagesSnap] = await Promise.all([
            contentRef.get(),
            messagesRef.get()
        ]);
        
        if (!docSnap.exists) {
            return { error: 'Content not found or has expired.' };
        }
        
        const data = docSnap.data() as SharedContent;
        const messages = messagesSnap.docs.map(doc => doc.data());

        return { 
            data: JSON.parse(JSON.stringify(data)),
            // @ts-ignore
            messages: JSON.parse(JSON.stringify(messages)),
        };

    } catch (e) {
        console.error(e);
        return { error: 'An unexpected error occurred.' };
    }
}


// --- Access Code Management Actions ---

export async function getAccessCode(): Promise<{ code: string }> {
    // In a real app this would come from a secure source, not a file.
    return { code: 'STUDENT1234' };
}

interface UpdateCodeState {
    success?: boolean;
    error?: string;
    newCode?: string;
}

export async function updateAccessCode(prevState: UpdateCodeState, formData: FormData): Promise<UpdateCodeState> {
    const newCode = formData.get('newCode') as string;
    
    if (!newCode || newCode.trim().length < 4) {
        return { error: 'Access code must be at least 4 characters long.' };
    }
    
    // In a real app, you would securely store this new code.
    // Here we just return it to show success.
    const trimmedCode = newCode.trim();
    
    revalidatePath('/collab'); 
    
    return { success: true, newCode: trimmedCode };
}

export async function createSession(userId: string, userName: string): Promise<{ sessionId: string }> {
  const sessionId = nanoid(8);
  const contentRef = adminDb.collection('content').doc(sessionId);

  const initialContent: Omit<SharedContent, 'id'> & { createdAt: any } = {
    type: 'text',
    content: '',
    senderName: userId, // Creator is the sender
    displayName: userName,
    createdAt: FieldValue.serverTimestamp(),
  };

  await contentRef.set(initialContent);
  return { sessionId };
}

export async function updateContent(sessionId: string, newContent: string) {
    const contentRef = adminDb.collection('content').doc(sessionId);
    await contentRef.update({
        content: newContent
    });
    revalidatePath(`/session/${sessionId}`);
}

export async function sendChatMessage(sessionId: string, text: string, senderId: string, senderName: string) {
    const messagesRef = adminDb.collection('content').doc(sessionId).collection('messages');
    await messagesRef.add({
        text,
        senderId,
        senderName,
        timestamp: FieldValue.serverTimestamp(),
    });
    revalidatePath(`/session/${sessionId}`);
}

export async function createInitialUser(userId: string, name: string | null, email: string | null, role: 'teacher' | 'student') {
    const userRef = adminDb.collection('users').doc(userId);
    const userSnap = await userRef.get();
    if (!userSnap.exists) {
        await userRef.set({
            id: userId,
            name: name || 'Anonymous',
            email: email,
            role: role,
            points: 0,
            createdAt: FieldValue.serverTimestamp()
        }, { merge: true });
    }
}

    