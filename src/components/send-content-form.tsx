
'use client';

import { useActionState, useEffect, useTransition } from 'react';
import { useToast } from '@/hooks/use-toast';
import { sendContent } from '@/app/actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2, Send } from 'lucide-react';

export function SendContentForm({ userName }: { userName: string }) {
    const [state, formAction] = useActionState(sendContent, {});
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
