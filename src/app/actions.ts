
'use server';

import { revalidatePath } from 'next/cache';
import { storageProvider } from '@/lib/database';
import { nanoid } from 'nanoid';
import { initializeFirebase } from '@/firebase';
import { collection, doc, getDoc, getDocs, increment, orderBy, query, setDoc, where, serverTimestamp, deleteDoc, addDoc, updateDoc, getFirestore } from 'firebase/firestore';
import type { SharedContent } from '@/lib/database';


interface SendState {
  id?: string;
  error?: string;
}

export async function sendContent(prevState: SendState, formData: FormData): Promise<SendState> {
  const text = formData.get('text') as string;
  const file = formData.get('file') as File;
  const senderName = formData.get('senderName') as string;


  if (!text && (!file || file.size === 0)) {
    return { error: 'Please provide text, or drop a file to share.' };
  }

  try {
    const { app } = initializeFirebase();
    const firestore = getFirestore(app);
    let contentToStore: Omit<SharedContent, 'id'> & { createdAt: any };
    const textContent = formData.get('text') as string;
    const id = nanoid(8);
    const contentRef = doc(firestore, 'content', id);

    if (file && file.size > 0) {
      const buffer = await file.arrayBuffer();
      contentToStore = {
        type: 'file',
        content: Buffer.from(buffer).toString('base64'),
        filename: file.name,
        mimetype: file.type,
        senderName: senderName || 'Anonymous',
        createdAt: serverTimestamp(),
      };
    } else {
      contentToStore = {
        type: 'text',
        content: textContent,
        senderName: senderName || 'Anonymous',
        createdAt: serverTimestamp(),
      };
    }

    // Do not await this. Let it run in the background for a faster UI response.
    setDoc(contentRef, contentToStore);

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
      
    // Fallback to check persistent storage
    try {
        const { app } = initializeFirebase();
        const firestore = getFirestore(app);
        const contentRef = doc(firestore, 'content', trimmedId);
        const docSnap = await getDoc(contentRef);

        if (!docSnap.exists()) {
             return { error: 'Content not found or has expired.' };
        }
        
        const data = docSnap.data() as SharedContent;
        
        return { data };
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
}

async function storeUser(name: string, role: 'teacher' | 'student') {
    const { app } = initializeFirebase();
    const firestore = getFirestore(app);
    // Use a Firestore-safe ID, like a lowercase version of the name
    const userId = name.toLowerCase().replace(/\s+/g, '-');
    const userRef = doc(firestore, 'users', userId);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
        await setDoc(userRef, {
            name: name,
            role: role,
            points: 0,
            createdAt: new Date().toISOString()
        });
    }
}

export async function authenticateWithCode(code: string, name: string): Promise<AuthResult> {
    const studentAccessCode = await storageProvider.getAccessCode();
    if (code.trim() === studentAccessCode) {
        await storeUser(name, 'student');
        return { success: true, userName: name, userRole: 'student' };
    } else {
        return { success: false, error: 'The code you entered is invalid.' };
    }
}

// Reward System Actions
export async function awardPoint(senderName: string): Promise<{success: boolean; newScore?: number}> {
    if (!senderName) {
        return { success: false };
    }
    
    const { app } = initializeFirebase();
    const firestore = getFirestore(app);
    // Assuming senderName is unique enough to be an ID, or a lookup is needed
    const userId = senderName.toLowerCase().replace(/\s+/g, '-');
    const userRef = doc(firestore, 'users', userId);

    try {
        await setDoc(userRef, { points: increment(1) }, { merge: true });
        const updatedUser = await getDoc(userRef);
        const newScore = updatedUser.data()?.points;
        return { success: true, newScore };
    } catch (error) {
        console.error("Failed to award point:", error);
        return { success: false };
    }
}

export async function getUserPoints(userName: string): Promise<{points: number}> {
     if (!userName) return { points: 0 };
    const { app } = initializeFirebase();
    const firestore = getFirestore(app);
    const userId = userName.toLowerCase().replace(/\s+/g, '-');
    const userRef = doc(firestore, 'users', userId);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
        return { points: userSnap.data().points || 0 };
    }
    return { points: 0 };
}


export interface LeaderboardUser {
    name: string;
    points: number;
    role: 'teacher' | 'student';
}

export async function getLeaderboard(): Promise<{ teachers: LeaderboardUser[], students: LeaderboardUser[] }> {
    const { app } = initializeFirebase();
    const firestore = getFirestore(app);
    const usersRef = collection(firestore, 'users');
    
    const teacherQuery = query(usersRef, where('role', '==', 'teacher'), orderBy('points', 'desc'));
    const studentQuery = query(usersRef, where('role', '==', 'student'), orderBy('points', 'desc'));

    const [teacherSnap, studentSnap] = await Promise.all([
        getDocs(teacherQuery),
        getDocs(studentQuery)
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
    
    const { app } = initializeFirebase();
    const firestore = getFirestore(app);
    const contentRef = doc(firestore, 'content', trimmedId);
    const docSnap = await getDoc(contentRef);
    if (docSnap.exists()) {
        return { success: true };
    }
    return { success: false, error: 'Session not found. Please check the code and try again.' };
}

export async function getSessionState(sessionId: string, userName?: string): Promise<ReceiveResult> {
    
    if (userName) {
        await storeUser(userName, 'student');
    }

    try {
        const { app } = initializeFirebase();
        const firestore = getFirestore(app);
        const contentRef = doc(firestore, 'content', sessionId);
        const docSnap = await getDoc(contentRef);

        if (!docSnap.exists()) {
            return { error: 'Content not found or has expired.' };
        }
        
        const data = docSnap.data() as SharedContent;
        // The document will be deleted on the session page after being read
        return { data };

    } catch (e) {
        console.error(e);
        return { error: 'An unexpected error occurred.' };
    }
}


// --- Access Code Management Actions ---

export async function getAccessCode(): Promise<{ code: string }> {
    const code = await storageProvider.getAccessCode();
    return { code };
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
    await storageProvider.setAccessCode(trimmedCode);
    
    revalidatePath('/collab'); 
    
    return { success: true, newCode: trimmedCode };
}

export async function createSession(userName: string): Promise<{ sessionId: string }> {
  const { app } = initializeFirebase();
  const firestore = getFirestore(app);
  const sessionId = nanoid(8);
  const contentRef = doc(firestore, 'content', sessionId);

  const initialContent: Omit<SharedContent, 'id'> & { createdAt: any } = {
    type: 'text',
    content: '',
    senderName: userName,
    createdAt: serverTimestamp(),
  };

  // Do not await this. Let it run in the background for a faster UI response.
  setDoc(contentRef, initialContent);
  return { sessionId };
}

export async function updateContent(sessionId: string, newContent: string) {
    const { app } = initializeFirebase();
    const firestore = getFirestore(app);
    const contentRef = doc(firestore, 'content', sessionId);
    await updateDoc(contentRef, {
        content: newContent
    });
    revalidatePath(`/session/${sessionId}`);
}

export async function sendChatMessage(sessionId: string, text: string, senderName: string) {
    const { app } = initializeFirebase();
    const firestore = getFirestore(app);
    const messagesRef = collection(firestore, 'content', sessionId, 'messages');
    await addDoc(messagesRef, {
        text,
        senderName,
        timestamp: serverTimestamp(),
    });
    revalidatePath(`/session/${sessionId}`);
}
