
'use server';

import { revalidatePath } from 'next/cache';
import { storageProvider } from '@/lib/database';
import { nanoid } from 'nanoid';
import { initializeFirebase } from '@/firebase';
import { collection, doc, getDoc, getDocs, increment, orderBy, query, setDoc, where, serverTimestamp, deleteDoc } from 'firebase/firestore';
import type { SharedContent } from '@/lib/database';


interface ChatMessage {
    sender: 'user' | 'peer';
    text: string;
    timestamp: number;
    senderName: string;
}

interface SendState {
  id?: string;
  error?: string;
  isRealtime?: boolean;
}

// Session store now handles multiple rooms, each with its own content, messages, and members.
const sessionStore = new Map<
  string,
  {
    status: 'pending' | 'connected';
    content?: SharedContent;
    messages: ChatMessage[];
    expiresAt: number;
    // Keep track of the original creator and members who have joined
    creatorName: string;
    members: Set<string>;
  }
>();
const EXPIRY_DURATION = 5 * 60 * 1000; // 5 minutes


export async function sendContent(prevState: SendState, formData: FormData): Promise<SendState> {
  const text = formData.get('text') as string;
  const file = formData.get('file') as File;
  const useRealtime = formData.get('useRealtime') === 'true';
  const senderName = formData.get('senderName') as string;

  if (useRealtime) {
      const sessionId = nanoid(8);
      sessionStore.set(sessionId, {
          status: 'pending',
          messages: [],
          expiresAt: Date.now() + EXPIRY_DURATION,
          content: { type: 'text', content: text, senderName: senderName || 'Anonymous' },
          creatorName: senderName || 'Anonymous',
          members: new Set([senderName || 'Anonymous'])
      });
      return { id: sessionId, isRealtime: true };
  }

  if (!text && (!file || file.size === 0)) {
    return { error: 'Please provide text, or drop a file to share.' };
  }

  try {
    const { firestore } = initializeFirebase();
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
  messages?: ChatMessage[];
  error?: string;
}

const NANOID_REGEX = /^[a-zA-Z0-9_-]{8}$/;

export async function receiveContent(id: string): Promise<ReceiveResult> {
    const trimmedId = id.trim();
    if (!trimmedId || typeof trimmedId !== 'string' || !NANOID_REGEX.test(trimmedId)) {
        return { error: 'Invalid ID format. Please enter a valid 8-character ID.' };
    }

    // Check realtime sessions first
    if (sessionStore.has(trimmedId)) {
        const session = sessionStore.get(trimmedId)!;
        if (Date.now() > session.expiresAt) {
            sessionStore.delete(trimmedId);
            return { error: 'Content not found or has expired.' };
        }
        // This was the bug: returning an error if content was empty on a valid session.
        return { data: session.content, messages: session.messages };
    }
      
    // Fallback to check persistent storage
    try {
        const { firestore } = initializeFirebase();
        const contentRef = doc(firestore, 'content', trimmedId);
        const docSnap = await getDoc(contentRef);

        if (!docSnap.exists()) {
             return { error: 'Content not found or has expired.' };
        }
        
        const data = docSnap.data() as SharedContent;

        // One-time read, so we can delete it after fetching.
        await deleteDoc(contentRef);
        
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
    const { firestore } = initializeFirebase();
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


// Real-time session creation
interface CreateRealtimeSessionOutput {
  sessionId: string;
}

export async function createRealtimeSession(senderName: string): Promise<CreateRealtimeSessionOutput> {
    await storeUser(senderName, 'teacher');
    const sessionId = nanoid(8);
    sessionStore.set(sessionId, {
        status: 'pending',
        messages: [],
        expiresAt: Date.now() + EXPIRY_DURATION,
        // Start with empty content, can be updated later
        content: { type: 'text', content: '', senderName: senderName }, 
        creatorName: senderName,
        members: new Set([senderName])
    });
    return { sessionId };
}

export async function updateRealtimeContent(sessionId: string, text: string): Promise<{success: boolean, error?: string}> {
    if (!sessionStore.has(sessionId)) {
        return {success: false, error: 'Session not found.'};
    }
    const session = sessionStore.get(sessionId)!;
    if (Date.now() > session.expiresAt) {
        sessionStore.delete(sessionId);
        return {success: false, error: 'Session has expired.'};
    }
    
    session.content = { ...session.content!, content: text };
    if (session.status === 'pending') {
        session.status = 'connected';
    }

    return {success: true};
}

export async function sendRealtimeChatMessage(sessionId: string, text: string, senderName: string): Promise<{success: boolean, error?: string}> {
    if (!sessionStore.has(sessionId)) {
        return {success: false, error: 'Session not found.'};
    }
    const session = sessionStore.get(sessionId)!;
    if (Date.now() > session.expiresAt) {
        sessionStore.delete(sessionId);
        return {success: false, error: 'Session has expired.'};
    }
    // Differentiate between the creator ('user') and others ('peer')
    const senderType = session.creatorName === senderName ? 'user' : 'peer';
    session.messages.push({ sender: senderType, text, timestamp: Date.now(), senderName });
    return {success: true};
}

// Reward System Actions
export async function awardPoint(senderName: string): Promise<{success: boolean; newScore?: number}> {
    if (!senderName) {
        return { success: false };
    }
    
    const { firestore } = initializeFirebase();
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
    const { firestore } = initializeFirebase();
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
    const { firestore } = initializeFirebase();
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
    
    const session = sessionStore.get(trimmedId);
    if (!session) {
        // If not in memory, check Firestore for one-time content as a fallback.
        const { firestore } = initializeFirebase();
        const contentRef = doc(firestore, 'content', trimmedId);
        const docSnap = await getDoc(contentRef);
        if (docSnap.exists()) {
            return { success: true };
        }
        return { success: false, error: 'Session not found. Please check the code and try again.' };
    }

    if (Date.now() > session.expiresAt) {
        sessionStore.delete(trimmedId);
        return { success: false, error: 'This session has expired.' };
    }
    return { success: true };
}

export async function getSessionState(sessionId: string, userName?: string): Promise<ReceiveResult> {
    const session = sessionStore.get(sessionId);

    // If it's a real-time session, use the in-memory store.
    if (session) {
        if (Date.now() > session.expiresAt) {
            sessionStore.delete(sessionId);
            return { error: 'Session not found or has expired.' };
        }
        if (userName) {
            session.members.add(userName);
            await storeUser(userName, 'student');
        }
        if (session.status === 'pending') {
            session.status = 'connected';
        }
        return {
            data: session.content,
            messages: session.messages,
        };
    }
    
    // Otherwise, treat it as a one-time content fetch from Firestore.
    try {
        const { firestore } = initializeFirebase();
        const contentRef = doc(firestore, 'content', sessionId);
        const docSnap = await getDoc(contentRef);

        if (!docSnap.exists()) {
            return { error: 'Content not found or has expired.' };
        }
        
        const data = docSnap.data() as SharedContent;

        // Since this is a one-time get, we don't delete it here.
        // It's fetched on the session page directly.
        // This action's role for one-time content is just to verify existence.
        return { data, messages: [] };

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
