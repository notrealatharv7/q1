
'use client';

import { useActionState, useEffect, useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { sendContent } from '@/app/actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2, Send, Copy } from 'lucide-react';
import { Label } from './ui/label';

export function SendContentForm({ userName }: { userName: string }) {
    const [state, formAction, isPending] = useActionState(sendContent, {});
    const [generatedId, setGeneratedId] = useState<string | null>(null);
    const { toast } = useToast();

    useEffect(() => {
        if (state.id && !state.error) {
            toast({
                title: 'Content Shared!',
                description: `Your code is: ${state.id}`,
            });
            setGeneratedId(state.id);
        }
        if (state.error) {
             toast({
                variant: 'destructive',
                title: 'Share Failed',
                description: state.error,
            });
            setGeneratedId(null);
        }
    }, [state, toast]);

    const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        setGeneratedId(null); // Reset on new submission
        formAction(formData);
        (event.currentTarget as HTMLFormElement).reset();
    };

    const handleCopy = () => {
        if (!generatedId) return;
        navigator.clipboard.writeText(generatedId);
        toast({
            title: 'Copied to clipboard!',
            description: 'The share code has been copied.',
        });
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

                {generatedId && (
                    <div className="mt-4 p-3 border rounded-lg bg-secondary flex items-center justify-between">
                        <div>
                            <Label className="text-muted-foreground">Your Share Code</Label>
                            <p className="text-lg font-mono font-bold">{generatedId}</p>
                        </div>
                        <Button variant="ghost" size="icon" onClick={handleCopy}>
                            <Copy className="h-4 w-4" />
                        </Button>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
