
'use client';

import { useState, useTransition, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useFormState } from 'react-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Loader2, LogIn, Send, FileUp, ClipboardPaste } from 'lucide-react';
import { Header } from '@/components/header';
import { Label } from '@/components/ui/label';
import { joinSession, receiveContent, sendContent } from '../actions';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';


function JoinSessionForm() {
  const [sessionCode, setSessionCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await joinSession(sessionCode);
      if (result.success) {
        router.push(`/session/${sessionCode}`);
      } else {
        setError(result.error || 'An unknown error occurred.');
      }
    });
  };

  return (
    <Card className="shadow-lg max-w-md mx-auto">
      <CardHeader>
        <CardTitle>Join a Live Session</CardTitle>
        <CardDescription>Enter the 8-character code from your teacher to join the class.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="join-code">Session Code</Label>
            <Input
              id="join-code"
              name="code"
              placeholder="Enter session code"
              className="font-mono text-lg h-12"
              value={sessionCode}
              onChange={(e) => setSessionCode(e.target.value)}
              disabled={isPending}
              required
              maxLength={8}
            />
          </div>
          {error && (
            <Alert variant="destructive">
              <AlertTitle>Join Failed</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <Button type="submit" size="lg" className="w-full" disabled={isPending}>
            {isPending ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <LogIn className="mr-2 h-5 w-5" />}
            Join Session
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function SendContentForm({ userName }: { userName: string }) {
    const [state, formAction] = useFormState(sendContent, {});
    const [isPending, startTransition] = useTransition();
    const { toast } = useToast();

    useEffect(() => {
        if (state.id && !state.error) {
            toast({
                title: 'Content Shared!',
                description: `Your code is: ${state.id}`,
            });
        }
        if (state.error) {
             toast({
                variant: 'destructive',
                title: 'Share Failed',
                description: state.error,
            });
        }
    }, [state, toast]);

    const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => {
            formAction(formData);
        });
        (event.currentTarget as HTMLFormElement).reset();
    };

    return (
        <Card className="shadow-lg">
            <CardHeader>
                <CardTitle>Share Content</CardTitle>
                <CardDescription>Share text or a file and get a unique code.</CardDescription>
            </CardHeader>
            <CardContent>
                 <form onSubmit={handleFormSubmit} className="space-y-4">
                    <input type="hidden" name="senderName" value={userName} />
                    <div className="grid w-full gap-2">
                        <Textarea name="text" placeholder="Type your message here to share." disabled={isPending} />
                        <Input id="file" name="file" type="file" disabled={isPending} />
                    </div>
                    <Button type="submit" className="w-full" disabled={isPending}>
                        {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                        Get Share Code
                    </Button>
                </form>
            </CardContent>
        </Card>
    );
}

function ReceiveContentForm() {
    const [receiveId, setReceiveId] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    const handleReceiveSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        if (!receiveId.trim()) {
            setError('Please enter a code.');
            return;
        }
        startTransition(async () => {
            const result = await receiveContent(receiveId);
            if (result.error) {
                setError(result.error);
            } else {
                 router.push(`/session/${receiveId}`);
            }
        });
    };
    
    return (
         <Card className="shadow-lg">
            <CardHeader>
                <CardTitle>Receive Content</CardTitle>
                <CardDescription>Enter a code to view shared content.</CardDescription>
            </CardHeader>
            <CardContent>
                 <form onSubmit={handleReceiveSubmit} className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="receive-code">Share Code</Label>
                        <Input
                        id="receive-code"
                        placeholder="Enter 8-character code"
                        value={receiveId}
                        onChange={(e) => setReceiveId(e.target.value)}
                        disabled={isPending}
                        maxLength={8}
                        />
                    </div>
                     {error && (
                        <Alert variant="destructive">
                            <AlertTitle>Error</AlertTitle>
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    )}
                    <Button type="submit" className="w-full" disabled={isPending}>
                        {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ClipboardPaste className="mr-2 h-4 w-4" />}
                        Get Content
                    </Button>
                </form>
            </CardContent>
        </Card>
    );
}


export default function StudentDashboardPage() {
  const router = useRouter();
  const [isClient, setIsClient] = useState(false);
  const [userName, setUserName] = useState('');
  const [userRole, setUserRole] = useState('');

  useEffect(() => {
    const isAuthenticated = sessionStorage.getItem('isAuthenticated');
    const name = sessionStorage.getItem('userName');
    const role = sessionStorage.getItem('userRole');

    if (isAuthenticated !== 'true' || !name || !role) {
      router.replace('/');
      return;
    }
    
    if (role === 'teacher') {
        router.replace('/collab');
        return;
    }

    setUserName(name);
    setUserRole(role);
    setIsClient(true);
  }, [router]);


  if (!isClient) {
     return (
        <div className="flex flex-col min-h-dvh bg-background font-body">
            <Header />
            <main className="flex-1 w-full container mx-auto px-4 py-8 flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </main>
        </div>
    );
  }

  return (
    <div className="flex flex-col min-h-dvh bg-background font-body">
      <Header />
      <main className="flex-1 w-full container mx-auto px-4 py-8">
        <div className="mb-8">
            <h1 className="text-2xl font-bold">Student Dashboard</h1>
            <p className="text-muted-foreground">Join a session or share and receive content.</p>
        </div>
        
        <Tabs defaultValue="join" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="join">Join a Live Session</TabsTrigger>
            <TabsTrigger value="share">Share & Receive</TabsTrigger>
          </TabsList>
          <TabsContent value="join" className="pt-6">
            <JoinSessionForm />
          </TabsContent>
          <TabsContent value="share" className="pt-6">
            <div className="grid md:grid-cols-2 gap-6">
              <SendContentForm userName={userName} />
              <ReceiveContentForm />
            </div>
          </TabsContent>
        </Tabs>

      </main>
       <footer className="py-4 text-center text-sm text-muted-foreground">
        <p>MADE BY S1 BATCH FOR CEP.</p>
      </footer>
    </div>
  );
}
