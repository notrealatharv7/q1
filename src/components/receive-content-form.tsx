
'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { receiveContent } from '@/app/actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Loader2, ClipboardPaste } from 'lucide-react';

export function ReceiveContentForm() {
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
