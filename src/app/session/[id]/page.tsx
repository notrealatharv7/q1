
'use client';

import { useState, useTransition, useEffect, useRef } from 'react';
import { Loader2, Award, Copy, Share2 } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';

import { getSessionState, awardPoint, updateContent } from '@/app/actions';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { ContentDisplay } from '@/components/content-display';
import type { SharedContent } from '@/lib/database';
import { ChatBox } from '@/components/chat-box';
import { useToast } from '@/hooks/use-toast';
import { Header } from '@/components/header';
import { useUser } from '@/firebase';

interface ChatMessage {
  text: string;
  timestamp: string;
  senderName: string;
}


interface ReceiveResult {
  data?: SharedContent;
  messages?: ChatMessage[];
  error?: string;
}

export default function SessionPage() {
  const [isPolling, startPollingTransition] = useTransition();
  const [isAwarding, startAwardingTransition] = useTransition();
  const [isAutoSaving, startAutoSaveTransition] = useTransition();

  const [result, setResult] = useState<ReceiveResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  
  const params = useParams();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  
  const pollIntervalRef = useRef<NodeJS.Timeout>();
  const autoSaveTimeoutRef = useRef<NodeJS.Timeout>();

  const [rewarded, setRewarded] = useState(new Set<string>());
  const { toast } = useToast();
  const router = useRouter();

  const { user: firebaseUser, loading: firebaseLoading } = useUser();
  const [userName, setUserName] = useState('');
  const [userRole, setUserRole] = useState('');
  const [userId, setUserId] = useState('');
  const [isClient, setIsClient] = useState(false);
  const [textContent, setTextContent] = useState('');

  const isTeacher = userRole === 'teacher';

  useEffect(() => {
    setIsClient(true);
    if (firebaseLoading) return;

    let name: string | null = null;
    let role: string | null = null;
    let uId: string | null = null;

    if (firebaseUser) { // Teacher is logged in via Firebase
        name = firebaseUser.displayName;
        role = 'teacher';
        uId = firebaseUser.uid;
    } else { // Student uses sessionStorage
        name = sessionStorage.getItem('userName');
        role = sessionStorage.getItem('userRole');
        uId = sessionStorage.getItem('userId');
    }
    
    if (name && role && uId) {
        setUserName(name);
        setUserRole(role);
        setUserId(uId);
    } else {
        router.replace('/');
    }

  }, [firebaseUser, firebaseLoading, router]);
  
  const fetchContent = (sessionId: string) => {
    if (!isClient) return;
    startPollingTransition(async () => {
        const res = await getSessionState(sessionId, userId, userName);
        setIsLoading(false);

        if (res.error) {
            setResult({ error: res.error });
            if (pollIntervalRef.current) {
                clearInterval(pollIntervalRef.current);
            }
            return;
        }

        setResult(prevResult => {
            // Only update text content if it's different and we are not the teacher currently editing
            if (JSON.stringify(prevResult?.data?.content) !== JSON.stringify(res.data?.content)) {
                if (res.data?.type === 'text' && !isTeacher) {
                    setTextContent(res.data.content);
                } else if (res.data?.type === 'text' && isTeacher && !textContent) {
                    // Pre-fill for teacher on first load
                     setTextContent(res.data.content);
                }
            }
            return res;
        });

        if (!res.error && !pollIntervalRef.current) {
          pollIntervalRef.current = setInterval(() => fetchContent(sessionId), 2000);
        }
    });
  }

  useEffect(() => {
    if (isClient && id && userId && userName) {
      fetchContent(id);
    }
    return () => {
        if(pollIntervalRef.current) {
            clearInterval(pollIntervalRef.current);
            pollIntervalRef.current = undefined;
        }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isClient, id, userId, userName]);

  useEffect(() => {
    if (isTeacher && result?.data?.type === 'text') {
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current);
      }
      autoSaveTimeoutRef.current = setTimeout(() => {
        if (result.data?.content !== textContent) {
          startAutoSaveTransition(async () => {
            await updateContent(id, textContent);
            toast({ title: "Autosaved!", description: "Your changes have been saved." });
          });
        }
      }, 1500); // Autosave after 1.5 seconds of inactivity
    }
     return () => {
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current);
      }
    }
  }, [textContent, id, isTeacher, result?.data?.type, result?.data?.content, startAutoSaveTransition, toast]);


  const handleReward = () => {
      if (!result?.data?.senderName || !id) return;
      startAwardingTransition(async () => {
        const res = await awardPoint(result.data.senderName);
        if (res.success) {
            setRewarded(prev => new Set(prev).add(id));
            toast({
                title: 'Success',
                description: `You awarded 1 point to ${result.data?.senderName}.`,
            });
        } else {
             toast({
                variant: 'destructive',
                title: 'Error',
                description: 'Failed to award point.',
            });
        }
      });
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(id);
    toast({
      title: 'Copied to clipboard!',
      description: 'The session code has been copied.',
    });
  };

  const handleShare = () => {
     const shareUrl = `${window.location.origin}/join`;
     navigator.clipboard.writeText(shareUrl);
     toast({
      title: 'Share Link Copied!',
      description: 'A link for students to join has been copied. They will need the session code.',
    });
  }

  if (!isClient || isLoading || firebaseLoading) {
     return (
        <div className="flex flex-col min-h-dvh bg-background font-body">
            <Header />
            <main className="flex-1 w-full container mx-auto px-4 py-8 flex items-center justify-center">
                <div className="flex items-center text-muted-foreground">
                    <Loader2 className="mr-2 h-6 w-6 animate-spin" />
                    <p>Loading session...</p>
                </div>
            </main>
        </div>
    );
  }

  if (result?.error) {
    return (
        <div className="flex flex-col min-h-dvh bg-background font-body">
            <Header />
            <main className="flex-1 w-full container mx-auto px-4 py-8 flex items-center justify-center">
                 <Alert variant="destructive" className="w-full max-w-md">
                    <AlertTitle>Session Error</AlertTitle>
                    <AlertDescription>{result.error}</AlertDescription>
                    <Button onClick={() => router.push(userRole === 'teacher' ? '/collab' : '/join')} className="mt-4">
                       Go back
                    </Button>
                </Alert>
            </main>
        </div>
    );
  }

  if (!result?.data) {
     return (
        <div className="flex flex-col min-h-dvh bg-background font-body">
            <Header />
            <main className="flex-1 w-full container mx-auto px-4 py-8 flex items-center justify-center">
                <div className="flex items-center text-muted-foreground">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    <p>Waiting for content...</p>
                </div>
            </main>
        </div>
    );
  }

  const canReward = result?.data && id && !rewarded.has(id) && result.data.senderName !== userName;

  return (
    <div className="flex flex-col min-h-dvh bg-background font-body">
      <Header />
       <main className="flex-1 w-full container mx-auto px-4 py-8">
         <div className="flex flex-col md:flex-row gap-4 justify-between md:items-center">
            <div>
                <h1 className="text-2xl font-bold">Session Active</h1>
                <div className="flex items-center gap-2 text-muted-foreground">
                    <span>Session Code:</span>
                    <span className="font-mono text-primary">{id}</span>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleCopy}>
                        <Copy className="h-4 w-4" />
                    </Button>
                </div>
            </div>
             {isTeacher && (
                <Button onClick={handleShare}>
                    <Share2 className="mr-2 h-4 w-4" />
                    Share Session
                </Button>
             )}
        </div>

        <div className="mt-6 space-y-6">
            <ContentDisplay
                content={{
                    ...result.data,
                    // Use the local textContent for editable display
                    content: result.data.type === 'text' ? textContent : result.data.content,
                }}
                isEditable={isTeacher && result.data.type === 'text'}
                onContentChange={setTextContent}
            />

            {canReward && (
            <Button onClick={handleReward} disabled={isAwarding} className="w-full">
                {isAwarding ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Award className="mr-2 h-5 w-5" />}
                Reward Sender (1 Point)
            </Button>
            )}
            
            <ChatBox
                sessionId={id}
                userName={userName}
                initialMessages={result?.messages}
                creatorName={result.data.senderName}
            />
        </div>
       </main>
    </div>
  );
}

    