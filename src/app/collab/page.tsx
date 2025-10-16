
'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { createSession } from '../actions';
import { Loader2, PlusCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SendContentForm } from '@/components/send-content-form';
import { useUser } from '@/firebase';
import { ManageAccessCodeCard } from '@/components/manage-access-code';

function CreateSessionCard({ userName }: { userName: string }) {
    const router = useRouter();
    const [isCreating, startCreatingTransition] = useTransition();
    const { toast } = useToast();

    const handleCreateSession = () => {
        startCreatingTransition(async () => {
            const { sessionId, error } = await createSession(userName);
            if (error) {
                toast({
                    variant: 'destructive',
                    title: 'Failed to Create Session',
                    description: (
                      <pre className="mt-2 w-[340px] rounded-md bg-slate-950 p-4">
                        <code className="text-white">{error}</code>
                      </pre>
                    ),
                });
            } else {
                router.push(`/session/${sessionId}`);
            }
        });
    };

    return (
        <Card className="w-full max-w-md shadow-lg">
            <CardHeader>
                <CardTitle>Create a Live Session</CardTitle>
                <CardDescription>Start a new real-time session for your students to join.</CardDescription>
            </CardHeader>
            <CardContent>
                <Button onClick={handleCreateSession} disabled={isCreating} className="w-full" size="lg">
                    {isCreating ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <PlusCircle className="mr-2 h-5 w-5" />}
                    Create New Session
                </Button>
            </CardContent>
        </Card>
    );
}

export default function CollabPage() {
  const { user, loading } = useUser();
  const router = useRouter();
  const userName = user?.displayName || '';
  
  useEffect(() => {
    // This is the protected route logic.
    // If auth is done loading and there's no user, redirect to login.
    if (!loading && !user) {
      router.replace('/');
    }
  }, [user, loading, router]);


  if (loading || !user) {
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
            <h1 className="text-2xl font-bold">Teacher Dashboard</h1>
            <p className="text-muted-foreground">Welcome, {userName}. Create live sessions or share content.</p>
        </div>

        <Tabs defaultValue="live" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="live">Live Sessions</TabsTrigger>
            <TabsTrigger value="share">Share Content</TabsTrigger>
          </TabsList>
          <TabsContent value="live" className="pt-6">
            <div className="max-w-md mx-auto space-y-6">
              <CreateSessionCard userName={userName} />
              <ManageAccessCodeCard />
            </div>
          </TabsContent>
          <TabsContent value="share" className="pt-6">
            <div className="max-w-md mx-auto">
              <SendContentForm userName={userName} />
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
