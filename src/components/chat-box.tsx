
'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { Loader2, Send } from 'lucide-react';
import { getSessionState, sendChatMessage } from '@/app/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from './ui/card';
import { ScrollArea } from './ui/scroll-area';
import { cn } from '@/lib/utils';
import { Badge } from './ui/badge';

interface ChatMessage {
  text: string;
  timestamp: string;
  senderName: string;
}

interface ChatBoxProps {
  sessionId: string;
  userName: string;
  initialMessages?: ChatMessage[];
  creatorName: string;
}

export function ChatBox({ sessionId, userName, initialMessages = [], creatorName }: ChatBoxProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [isSending, startSendingTransition] = useTransition();
  const [isPolling, startPollingTransition] = useTransition();
  const pollIntervalRef = useRef<NodeJS.Timeout>();
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    setMessages(initialMessages);
  }, [initialMessages]);
  
  const fetchMessages = () => {
    startPollingTransition(async () => {
      const res = await getSessionState(sessionId);
      if (res.messages) {
        if (res.messages.length > messages.length) {
            setMessages(res.messages);
        }
      }
      if (res.error && pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    });
  };

  useEffect(() => {
    // This effect is now managed by the parent SessionPage component
    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current)
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  useEffect(() => {
    const scrollViewport = scrollAreaRef.current?.querySelector('div[data-radix-scroll-area-viewport]');
    if (scrollViewport) {
        scrollViewport.scrollTop = scrollViewport.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const formData = new FormData(form);
    const text = formData.get('message') as string;
    if (!text.trim()) return;

    form.reset();

    startSendingTransition(async () => {
      setMessages((prev) => [...prev, { text, timestamp: new Date().toISOString(), senderName: userName }]);
      await sendChatMessage(sessionId, text, userName);
    });
  };

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>Session Chat</CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-64 pr-4" ref={scrollAreaRef}>
          <div className="space-y-4">
            {messages.map((msg, index) => (
              <div
                key={index}
                className={cn(
                  'flex flex-col gap-1',
                  msg.senderName === userName ? 'items-end' : 'items-start'
                )}
              >
                 <div
                  className={cn(
                    'max-w-xs rounded-lg p-3',
                    msg.senderName === userName
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted'
                  )}
                >
                  <p className="text-sm">{msg.text}</p>
                </div>
                <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{msg.senderName}</span>
                    {msg.senderName === creatorName && <Badge variant="secondary">Teacher</Badge>}
                </div>
              </div>
            ))}
             {messages.length === 0 && (
                <div className="text-center text-muted-foreground pt-12">
                    No messages yet. Say hello!
                </div>
             )}
          </div>
        </ScrollArea>
      </CardContent>
      <CardFooter>
        <form onSubmit={handleSendMessage} className="w-full flex items-center space-x-2">
          <Input
            name="message"
            placeholder="Type a message..."
            disabled={isSending}
            autoComplete="off"
          />
          <Button type="submit" size="icon" disabled={isSending}>
            {isSending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </form>
      </CardFooter>
    </Card>
  );
}

    