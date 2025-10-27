
'use server';

import { revalidatePath } from 'next/cache';
import { nanoid } from 'nanoid';
import type { SharedContent } from '@/lib/database';
import { initializeFirebase } from '@/firebase';
import { collection, doc, getDoc, setDoc, updateDoc, addDoc, runTransaction, where, getDocs, orderBy, query, serverTimestamp } from 'firebase/firestore';
import { FirestorePermissionError, type SecurityRuleContext } from '@/firebase/errors';
import { errorEmitter } from '@/firebase/error-emitter';


// This function initializes the REAL Firestore database connection
function getDb() {
    const { firestore } = initializeFirebase();
    return firestore;
}

interface SendState {
  id?: string;
  error?: string;
}

export async function sendContent(prevState: SendState, formData: FormData): Promise<SendState> {
  const text = formData.get('text') as string;
  const file = formData.get('file') as File;
  const senderId = formData.get('senderId') as string; // Expecting UID from form
  const senderName = formData.get('senderName') as string;

  if (!senderName) {
    return { error: 'Authentication error: User name is missing.' };
  }
  
  if (!text && (!file || file.size === 0)) {
    return { error: 'Please provide text, or drop a file to share.' };
  }

  try {
    const db = getDb();
    const id = nanoid(8);
    const contentRef = doc(db, 'content', id);

    let contentToStore: Omit<SharedContent, 'id'> & { createdAt: any };

    if (file && file.size > 0) {
      const buffer = await file.arrayBuffer();
      contentToStore = {
        type: 'file',
        content: Buffer.from(buffer).toString('base64'),
        filename: file.name,
        mimetype: file.type,
        senderName: senderName,
        createdAt: serverTimestamp(),
      };
    } else {
      contentToStore = {
        type: 'text',
        content: text,
        senderName: senderName,
        createdAt: serverTimestamp(),
      };
    }

    await setDoc(contentRef, contentToStore);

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
  messages?: any[];
}

const NANOID_REGEX = /^[a-zA-Z0-9_-]{8}$/;

export async function receiveContent(id: string): Promise<ReceiveResult> {
    const trimmedId = id.trim();
    if (!trimmedId || typeof trimmedId !== 'string' || !NANOID_REGEX.test(trimmedId)) {
        return { error: 'Invalid ID format. Please enter a valid 8-character ID.' };
    }
      
    try {
        const db = getDb();
        const contentRef = doc(db, 'content', trimmedId);
        const docSnap = await getDoc(contentRef);

        if (!docSnap.exists()) {
             return { error: 'Content not found or has expired.' };
        }
        
        const data = docSnap.data() as SharedContent;
        
        // Firestore timestamps need to be serialized to be passed from server to client.
        const serializedData = JSON.parse(JSON.stringify({
            ...data,
            createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : null,
        }));
        
        return { data: serializedData };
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
    try {
        const db = getDb();
        const userRef = doc(db, 'users', userId);
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
            await setDoc(userRef, {
                name: name,
                role: role,
                points: 0,
                createdAt: serverTimestamp()
            });
        }
    } catch (error) {
        console.error('Error storing user:', error);
        // Don't throw - let the operation continue
    }
}

export async function authenticateWithCode(code: string, name: string): Promise<AuthResult> {
    const studentAccessCode = 'STUDENT1234'; 
    if (code.trim() === studentAccessCode) {
        const userId = `student-${name.toLowerCase().replace(/\s+/g, '-')}`;
        await storeUser(userId, name, 'student');
        return { success: true, userName: name, userRole: 'student', userId: userId };
    } else {
        return { success: false, error: 'The code you entered is invalid.' };
    }
}

export async function awardPoint(senderId: string): Promise<{success: boolean; newScore?: number}> {
    if (!senderId) {
        return { success: false };
    }
    const db = getDb();
    
    // In our app, senderId is the name, not the UID. We need to find the user by name.
    const usersRef = collection(db, 'users');
    const q = query(usersRef, where("name", "==", senderId));
    
    try {
        const querySnapshot = await getDocs(q);
        if (querySnapshot.empty) {
             throw new Error("User not found to award point to.");
        }

        const userDoc = querySnapshot.docs[0];
        const userRef = userDoc.ref;
        
        const result = await runTransaction(db, async (transaction) => {
            const freshUserDoc = await transaction.get(userRef);
            if (!freshUserDoc.exists()) {
                throw "Document does not exist!";
            }
            const newScore = (freshUserDoc.data().points || 0) + 1;
            transaction.update(userRef, { points: newScore });
            return newScore;
        });

        revalidatePath('/leaderboard');
        return { success: true, newScore: result };
    } catch (error) {
        console.error("Failed to award point:", error);
        return { success: false };
    }
}

export async function getUserPoints(userId: string): Promise<{points: number}> {
    if (!userId) return { points: 0 };
    
    try {
        const db = getDb();
        // Assuming userId is the user's name for students, or Firebase UID for teachers
        const usersRef = collection(db, 'users');
        const q = query(usersRef, where("name", "==", userId));
        const querySnapshot = await getDocs(q);
        
        if (!querySnapshot.empty) {
            const userDoc = querySnapshot.docs[0];
            return { points: userDoc.data().points || 0 };
        }

        // Fallback to check by doc ID for firebase users
        const userRef = doc(db, 'users', userId);
        const userDocById = await getDoc(userRef);
         if (userDocById.exists()) {
            return { points: userDocById.data().points || 0 };
        }
    } catch (error) {
        console.error('Error getting user points:', error);
    }

    return { points: 0 };
}

export interface LeaderboardUser {
    name: string;
    points: number;
    role: 'teacher' | 'student';
}

export async function getLeaderboard(): Promise<{ teachers: LeaderboardUser[], students: LeaderboardUser[] }> {
    try {
        const db = getDb();
        const usersRef = collection(db, 'users');
        
        const teacherQuery = query(usersRef, where('role', '==', 'teacher'), orderBy('points', 'desc'));
        const studentQuery = query(usersRef, where('role', '==', 'student'), orderBy('points', 'desc'));

        const [teacherSnap, studentSnap] = await Promise.all([
            getDocs(teacherQuery),
            getDocs(studentQuery)
        ]);

        const teachers = teacherSnap.docs.map(doc => doc.data() as LeaderboardUser);
        const students = studentSnap.docs.map(doc => doc.data() as LeaderboardUser);

        return { teachers, students };
    } catch (e: any) {
        console.error('Error fetching leaderboard:', e);
        // Return empty arrays on error instead of crashing
        return { teachers: [], students: [] };
    }
}

export async function joinSession(sessionId: string): Promise<{success: boolean; error?: string}> {
    const trimmedId = sessionId.trim();
    if (!trimmedId || !NANOID_REGEX.test(trimmedId)) {
        return { success: false, error: 'Invalid session code format. Please check the code and try again.' };
    }
    const db = getDb();
    const contentRef = doc(db, 'content', trimmedId);
    const docSnap = await getDoc(contentRef);
    if (docSnap.exists()) {
        return { success: true };
    }
    return { success: false, error: 'Session not found. Please check the code and try again.' };
}

export async function getSessionState(sessionId: string, userId?: string, userName?: string): Promise<ReceiveResult> {
    const db = getDb();
    const sessionRef = doc(db, 'content', sessionId);
    const messagesRef = collection(db, 'content', sessionId, 'messages');

    try {
        if (userId && userName) {
            // This is a student joining, ensure their user doc exists.
            await storeUser(userId, userName, 'student');
        }

        const sessionSnap = await getDoc(sessionRef);

        if (!sessionSnap.exists()) {
            return { error: 'Session not found. Please check the code and try again.' };
        }
        
        const data = sessionSnap.data() as SharedContent;
        
        const messagesQuery = query(messagesRef, orderBy('timestamp', 'asc'));
        const messagesSnap = await getDocs(messagesQuery);
        const messages = messagesSnap.docs.map(doc => doc.data());
        
        const serializedData = JSON.parse(JSON.stringify({
            ...data,
            createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : null,
        }));
        const serializedMessages = JSON.parse(JSON.stringify(messages.map(msg => ({
            ...msg,
            timestamp: msg.timestamp?.toDate ? msg.timestamp.toDate().toISOString() : null,
        }))));

        return { 
            data: serializedData,
            messages: serializedMessages,
        };

    } catch (e: any) {
        if (e.code === 'permission-denied') {
             // Let's create a more specific error depending on what failed.
            // We'll assume the failure could be reading the session or listing messages.
            // A more robust implementation might try/catch them separately.
            const permissionError = new FirestorePermissionError({
                path: e.customData?.path || sessionRef.path, // Guess path if not available
                operation: e.customData?.operation || 'get',
            } satisfies SecurityRuleContext);
             return { error: permissionError.toShortString() };
        }
        console.error(e);
        return { error: 'An unexpected error occurred while fetching the session.' };
    }
}

export async function getAccessCode(): Promise<{ code: string }> {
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
    
    const trimmedCode = newCode.trim();
    revalidatePath('/collab'); 
    return { success: true, newCode: trimmedCode };
}

export async function createSession(userName: string): Promise<{ sessionId: string, error?: string }> {
  const db = getDb();
  const sessionId = nanoid(8);
  const contentRef = doc(db, 'content', sessionId);

  const initialContent = {
    type: 'text' as const,
    content: `Welcome to the session! I'm ${userName}.`,
    senderName: userName,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(contentRef, initialContent);
    return { sessionId };
  } catch (serverError: any) {
    if (serverError.code === 'permission-denied') {
        const permissionError = new FirestorePermissionError({
            path: contentRef.path,
            operation: 'create',
            requestResourceData: initialContent,
        } satisfies SecurityRuleContext);
        
        // This is a server action, so we can't emit to a client-side listener.
        // We'll return an error object that the client can inspect.
        console.error("Firestore Permission Error:", permissionError.toString());
        return { sessionId: '', error: permissionError.toShortString() };
    }
    return { sessionId: '', error: 'An unknown error occurred while creating the session.' };
  }
}

export async function updateContent(sessionId: string, newContent: string) {
    try {
        const db = getDb();
        const contentRef = doc(db, 'content', sessionId);
        await updateDoc(contentRef, {
            content: newContent
        });
        revalidatePath(`/session/${sessionId}`);
    } catch (error) {
        console.error('Error updating content:', error);
        // Don't throw - let the operation continue
    }
}

export async function sendChatMessage(sessionId: string, text: string, senderName: string) {
    try {
        const db = getDb();
        const messagesRef = collection(db, 'content', sessionId, 'messages');
        await addDoc(messagesRef, {
            text,
            senderName,
            timestamp: serverTimestamp(),
        });
        revalidatePath(`/session/${sessionId}`);
    } catch (error) {
        console.error('Error sending chat message:', error);
        // Don't throw - let the operation continue
    }
}

export async function createInitialUser(userId: string, name: string | null, email: string | null, role: 'teacher' | 'student') {
    try {
        const db = getDb();
        const userRef = doc(db, 'users', userId);
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
            await setDoc(userRef, {
                name: name || 'Anonymous',
                email: email,
                role: role,
                points: 0,
                createdAt: serverTimestamp()
            }, { merge: true });
        }
    } catch (error) {
        console.error('Error creating initial user:', error);
        // Don't throw - let the operation continue
    }
}

    