
'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { createRealtimeSession } from '../actions';
import { Loader2, PlusCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function CollabPage() {
  const router = useRouter();
  const [isClient, setIsClient] = useState(false);
  const [userName, setUserName] = useState('');
  const [isCreating, startCreatingTransition] = useTransition();
  const { toast } = useToast();

  useEffect(() => {
    const isAuthenticated = sessionStorage.getItem('isAuthenticated');
    const role = sessionStorage.getItem('userRole');
    const name = sessionStorage.getItem('userName');

    if (isAuthenticated !== 'true' || !role || !name) {
      router.replace('/');
      return;
    }
    
    // If a student lands here, redirect them to the join page
    if (role === 'student') {
        router.replace('/join');
        return;
    }

    setUserName(name);
    setIsClient(true);
  }, [router]);

  const handleCreateSession = () => {
    startCreatingTransition(async () => {
        try {
            const { sessionId } = await createRealtimeSession(userName);
            router.push(`/session/${sessionId}`);
        } catch (error) {
            toast({
                variant: 'destructive',
                title: 'Error',
                description: 'Failed to create a new session. Please try again.',
            });
        }
    });
  };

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
      <main className="flex-1 w-full container mx-auto px-4 py-8 flex items-center justify-center">
        <Card className="w-full max-w-md shadow-lg">
            <CardHeader>
                <CardTitle>Teacher Dashboard</CardTitle>
                <CardDescription>Create a new real-time session for your students to join.</CardDescription>
            </CardHeader>
            <CardContent>
                <Button onClick={handleCreateSession} disabled={isCreating} className="w-full" size="lg">
                    {isCreating ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <PlusCircle className="mr-2 h-5 w-5" />}
                    Create New Session
                </Button>
            </CardContent>
        </Card>
      </main>
      <footer className="py-4 text-center text-sm text-muted-foreground">
        <p>MADE BY S1 BATCH FOR CEP.</p>
      </footer>
    </div>
  );
}
