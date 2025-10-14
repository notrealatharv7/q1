
'use client';

import { useEffect, useTransition, useState, useActionState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { updateAccessCode, getAccessCode } from '@/app/actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2, KeyRound, RefreshCw, Copy } from 'lucide-react';
import { Label } from './ui/label';
import { Alert, AlertDescription, AlertTitle } from './ui/alert';

export function ManageAccessCodeCard() {
    const [state, formAction, isPending] = useActionState(updateAccessCode, { success: false, error: undefined, newCode: undefined });
    const [isFetching, startFetchingTransition] = useTransition();
    const { toast } = useToast();
    const [currentCode, setCurrentCode] = useState('Loading...');

    const fetchCode = () => {
        startFetchingTransition(async () => {
            const { code } = await getAccessCode();
            setCurrentCode(code);
        });
    }

    useEffect(() => {
        fetchCode();
    }, []);

    useEffect(() => {
        if (state.success && state.newCode) {
            toast({
                title: 'Access Code Updated!',
                description: `The new student access code is: ${state.newCode}`,
            });
            setCurrentCode(state.newCode);
        }
        if (state.error) {
             toast({
                variant: 'destructive',
                title: 'Update Failed',
                description: state.error,
            });
        }
    }, [state, toast]);

    const handleCopy = () => {
        if (currentCode === 'Loading...') return;
        navigator.clipboard.writeText(currentCode);
        toast({
            title: 'Copied to clipboard!',
            description: 'The access code has been copied.',
        });
    };

    return (
        <Card className="shadow-lg w-full max-w-md">
            <CardHeader>
                <CardTitle>Manage Access Code</CardTitle>
                <CardDescription>Set the code students will use to log in.</CardDescription>
            </CardHeader>
            <CardContent>
                 <div className="p-3 mb-4 border rounded-lg bg-secondary flex items-center justify-between">
                    <div>
                        <Label className="text-muted-foreground">Current Code</Label>
                        <p className="text-lg font-mono font-bold">{isFetching && currentCode === 'Loading...' ? <Loader2 className="h-4 w-4 animate-spin" /> : currentCode}</p>
                    </div>
                    <div className="flex items-center">
                        <Button variant="ghost" size="icon" onClick={fetchCode} disabled={isFetching}>
                            <RefreshCw className="h-4 w-4" />
                        </Button>
                         <Button variant="ghost" size="icon" onClick={handleCopy} disabled={isFetching || currentCode === 'Loading...'}>
                            <Copy className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
                 <form action={formAction} className="space-y-4" key={state.success ? 'form-reset' : 'form-initial'}>
                    <div className="space-y-2">
                        <Label htmlFor="newCode">New Access Code</Label>
                        <Input
                            id="newCode"
                            name="newCode"
                            placeholder="Enter new student code"
                            required
                            minLength={4}
                            disabled={isPending}
                        />
                    </div>
                     {state.error && (
                        <Alert variant="destructive">
                            <AlertTitle>Error</AlertTitle>
                            <AlertDescription>{state.error}</AlertDescription>
                        </Alert>
                    )}
                    <Button type="submit" className="w-full" disabled={isPending}>
                        {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <KeyRound className="mr-2 h-4 w-4" />}
                        Update Code
                    </Button>
                </form>
            </CardContent>
        </Card>
    );
}
