
'use server';

import { revalidatePath } from 'next/cache';
import { storageProvider, type SharedContent } from '@/lib/database';
import { nanoid } from 'nanoid';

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

// Reward system store
const userPointsStore = new Map<string, number>();

// This will now be the single source of truth for the student access code.
let studentAccessCode = 'STUDENT456';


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
    let contentToStore: SharedContent;
    const textContent = formData.get('text') as string;

    if (file && file.size > 0) {
      const buffer = await file.arrayBuffer();
      contentToStore = {
        type: 'file',
        content: Buffer.from(buffer).toString('base64'),
        filename: file.name,
        mimetype: file.type,
        senderName: senderName || 'Anonymous'
      };
    } else {
      contentToStore = {
        type: 'text',
        content: textContent,
        senderName: senderName || 'Anonymous'
      };
    }

    const id = await storageProvider.setContent(contentToStore);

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
        const data = await storageProvider.getContent(trimmedId);
        if (!data) {
            return { error: 'Content not found or has expired.' };
        }
        return { data };
    } catch (e) {
        return { error: 'An unexpected error occurred.' };
    }
}

interface AuthResult {
    success: boolean;
    error?: string;
}


export async function authenticateWithCode(code: string, role: 'teacher' | 'student'): Promise<AuthResult> {
    if (role === 'teacher') {
        // Teacher authentication is now handled by Firebase.
        return { success: false, error: 'Teacher login requires signing in with Google.' };
    }

    if (code.trim() === studentAccessCode) {
        return { success: true };
    } else {
        return { success: false, error: 'The code you entered is invalid.' };
    }
}

// Real-time session creation
interface CreateRealtimeSessionOutput {
  sessionId: string;
}

export async function createRealtimeSession(senderName: string): Promise<CreateRealtimeSessionOutput> {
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
    const currentPoints = userPointsStore.get(senderName) || 0;
    const newPoints = currentPoints + 1;
    userPointsStore.set(senderName, newPoints);
    return { success: true, newScore: newPoints };
}

export async function getUserPoints(userName: string): Promise<{points: number}> {
    return { points: userPointsStore.get(userName) || 0 };
}

export async function joinSession(sessionId: string): Promise<{success: boolean; error?: string}> {
    const trimmedId = sessionId.trim();
    if (!trimmedId || !NANOID_REGEX.test(trimmedId)) {
        return { success: false, error: 'Invalid session code format. Please check the code and try again.' };
    }
    
    const session = sessionStore.get(trimmedId);
    if (!session) {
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

    if (!session) {
        return { error: 'Session not found or has expired.' };
    }

    if (Date.now() > session.expiresAt) {
        sessionStore.delete(sessionId);
        return { error: 'Session not found or has expired.' };
    }

    if (userName) {
        session.members.add(userName);
    }
     if (session.status === 'pending') {
        session.status = 'connected';
    }

    return {
        data: session.content,
        messages: session.messages,
    };
}


// --- Access Code Management Actions ---

export async function getAccessCode(): Promise<{ code: string }> {
    // In a real app, you'd check if the user is a teacher here.
    // For now, we assume this is only called from the teacher dashboard.
    return { code: studentAccessCode };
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
    
    // Again, you would verify the user's teacher role here in a real app.
    studentAccessCode = newCode.trim();
    
    // Revalidate the path to ensure any cached data is updated if needed, though not strictly necessary here.
    revalidatePath('/collab'); 
    
    return { success: true, newCode: studentAccessCode };
}
