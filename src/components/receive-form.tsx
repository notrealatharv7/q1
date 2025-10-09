
'use client';

import { useState, useTransition, useEffect, useRef } from 'react';
import { Loader2, Search, Award } from 'lucide-react';

import { receiveContent, awardPoint } from '@/app/actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { ContentDisplay } from './content-display';
import type { SharedContent } from '@/lib/database';
import { ChatBox } from './chat-box';
import { useToast } from '@/hooks/use-toast';

interface ChatMessage {
  sender: 'user' | 'peer';
  text: string;
  timestamp: number;
}


interface ReceiveResult {
  data?: SharedContent;
  messages?: ChatMessage[];
  error?: string;
}

export function ReceiveForm() {
  const [isPending, startTransition] = useTransition();
  const [isAwarding, startAwardingTransition] = useTransition();
  const [result, setResult] = useState<ReceiveResult | null>(null);
  const [id, setId] = useState('');
  const pollIntervalRef = useRef<NodeJS.Timeout>();
  const [rewarded, setRewarded] = useState(new Set<string>());
  const { toast } = useToast();
  const [userName, setUserName] = useState('');
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
    setUserName(sessionStorage.getItem('userName') || '');
  }, []);

  const isRealtimeSession = result && !result.error;
  const isWaitingForContent = isRealtimeSession && !result.data;

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!id) return;
    setResult(null);
    if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
    }
    fetchContent(id);
  };

  const fetchContent = (sessionId: string) => {
    startTransition(async () => {
        const res = await receiveContent(sessionId);
        setResult(res);

        if (!res.error && !pollIntervalRef.current) {
          // Start polling if it's a realtime session
          pollIntervalRef.current = setInterval(async () => {
              const pollRes = await receiveContent(sessionId);
              if(pollRes.error) {
                  setResult(pollRes);
                  clearInterval(pollIntervalRef.current);
              } else {
                  setResult(pollRes);
              }
          }, 2000);
        } else if (res.error && pollIntervalRef.current) {
            clearInterval(pollIntervalRef.current);
        }
    });
  }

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

  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash) {
      const id = hash.split('?')[0];
      setId(id);
      window.location.hash = '';
      if(id) {
        fetchContent(id);
      }
    }

    return () => {
        if(pollIntervalRef.current) {
            clearInterval(pollIntervalRef.current);
        }
    }
  }, []);

  const canReward = result?.data && id && !rewarded.has(id) && result.data.senderName !== userName;

  if (!isClient) {
    return null;
  }

  return (
    <Card className="shadow-lg">
      <CardHeader>
        <CardTitle>Receive Content</CardTitle>
        <CardDescription>Enter the shared ID to view or download the content.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="flex items-center space-x-2">
          <Input
            name="id"
            placeholder="Enter share ID"
            className="font-mono text-lg h-12"
            value={id}
            onChange={(e) => setId(e.target.value)}
            disabled={isPending && !result}
            required
          />
          <Button type="submit" size="icon" className="h-12 w-12" disabled={isPending && !result}>
            {isPending && !result ? <Loader2 className="h-6 w-6 animate-spin" /> : <Search className="h-6 w-6" />}
          </Button>
        </form>

        <div className="mt-6">
          {result?.error && (
            <Alert variant="destructive">
              <AlertTitle>Error</AlertTitle>
              <AlertDescription>{result.error}</AlertDescription>
            </Alert>
          )}

          {isWaitingForContent && (
             <div className="flex items-center justify-center p-8">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="ml-4 text-muted-foreground">Waiting for content...</p>
             </div>
          )}

          {result?.data && (
            <>
              <ContentDisplay content={result.data} />
              {canReward && (
                <Button onClick={handleReward} disabled={isAwarding} className="w-full mt-4">
                  {isAwarding ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Award className="mr-2 h-5 w-5" />}
                  Reward Sender (1 Point)
                </Button>
              )}
            </>
          )}
          
          {isRealtimeSession && id && (
            <ChatBox sessionId={id} sender="peer" initialMessages={result?.messages} />
          )}
        </div>
      </CardContent>
    </Card>
  );
}
