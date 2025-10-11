
'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { Loader2, Send } from 'lucide-react';
import { getSessionState, sendRealtimeChatMessage } from '@/app/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from './ui/card';
import { ScrollArea } from './ui/scroll-area';
import { cn } from '@/lib/utils';
import { Badge } from './ui/badge';

interface ChatMessage {
  sender: 'user' | 'peer';
  text: string;
  timestamp: number;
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
    pollIntervalRef.current = setInterval(fetchMessages, 3000);
    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current)
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, messages.length]);

  useEffect(() => {
    if (scrollAreaRef.current) {
        const scrollable = scrollAreaRef.current.querySelector('div');
        if (scrollable) {
            scrollable.scrollTop = scrollable.scrollHeight;
        }
    }
  }, [messages]);

  const handleSendMessage = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const text = formData.get('message') as string;
    if (!text.trim()) return;

    (e.currentTarget as HTMLFormElement).reset();

    const senderType = creatorName === userName ? 'user' : 'peer';

    startSendingTransition(async () => {
      setMessages((prev) => [...prev, { sender: senderType, text, timestamp: Date.now(), senderName: userName }]);
      await sendRealtimeChatMessage(sessionId, text, userName);
      fetchMessages(); // Fetch immediately after sending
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
