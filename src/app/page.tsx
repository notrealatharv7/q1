
'use client';

import { useState, useTransition, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Link, Loader2 } from 'lucide-react';
import { authenticateWithCode } from './actions';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { useFirebaseApp, useUser } from '@/firebase';
import Image from 'next/image';

function GoogleSignInButton() {
  const app = useFirebaseApp();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const handleSignIn = () => {
    setError(null);
    startTransition(async () => {
      try {
        const auth = getAuth(app);
        const provider = new GoogleAuthProvider();
        await signInWithPopup(auth, provider);
        // The useUser hook will handle redirection
      } catch (e: any) {
        console.error(e);
        setError(e.message || 'Failed to sign in with Google.');
      }
    });
  };

  return (
    <div className="space-y-4">
      <Button onClick={handleSignIn} size="lg" className="w-full" disabled={isPending}>
        {isPending ? (
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        ) : (
          <>
            <Image src="/google-logo.svg" alt="Google" width={20} height={20} className="mr-2" />
            Sign in with Google
          </>
        )}
      </Button>
      {error && (
        <Alert variant="destructive">
          <AlertTitle>Authentication Failed</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}


export default function LoginPage() {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [role, setRole] = useState<'teacher' | 'student'>('student');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const { user, loading } = useUser();

  useEffect(() => {
    if (loading) return; // Wait until Firebase auth state is loaded
    if (user) {
        // If user is authenticated via Firebase, they must be a teacher
        sessionStorage.setItem('userRole', 'teacher');
        router.push('/collab');
    }
  }, [user, loading, router]);


  const handleStudentSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim()) {
        setError('Please enter your name.');
        return;
    }
    setError(null);
    startTransition(async () => {
      const result = await authenticateWithCode(code, role);
      if (result.success) {
        // For students, we still use sessionStorage for simplicity
        sessionStorage.setItem('isAuthenticated', 'true');
        sessionStorage.setItem('userName', name);
        sessionStorage.setItem('userRole', role);
        router.push('/join');
      } else {
        setError(result.error || 'An unknown error occurred.');
      }
    });
  };
  
  if (loading) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center bg-secondary p-4">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </main>
    )
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-secondary p-4">
        <div className="w-full max-w-md">
          <div className="flex items-center justify-center gap-3 mb-6">
             <Link className="h-8 w-8 text-primary" />
             <h1 className="text-3xl font-bold tracking-tight">Collab Notes</h1>
          </div>
          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle>Join Collaboration</CardTitle>
              <CardDescription>Select your role to continue.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                 <div className="space-y-3">
                    <Label>I am a...</Label>
                    <RadioGroup
                        defaultValue="student"
                        className="grid grid-cols-2 gap-4"
                        value={role}
                        onValueChange={(value: 'teacher' | 'student') => setRole(value)}
                        disabled={isPending}
                    >
                        <div>
                            <RadioGroupItem value="student" id="student" className="peer sr-only" />
                            <Label
                                htmlFor="student"
                                className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary"
                            >
                                Student
                            </Label>
                        </div>
                         <div>
                            <RadioGroupItem value="teacher" id="teacher" className="peer sr-only" />
                            <Label
                                htmlFor="teacher"
                                className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary"
                            >
                                Teacher
                            </Label>
                        </div>
                    </RadioGroup>
                 </div>
                
                 {role === 'teacher' ? (
                    <GoogleSignInButton />
                 ) : (
                    <form onSubmit={handleStudentSubmit} className="space-y-4">
                        <div className="space-y-2">
                        <Label htmlFor="name">Your Name</Label>
                        <Input
                            id="name"
                            name="name"
                            placeholder="Enter your name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            disabled={isPending}
                            required
                        />
                        </div>
                        <div className="space-y-2">
                        <Label htmlFor="code">Access Code</Label>
                        <Input
                            id="code"
                            name="code"
                            placeholder="Enter access code"
                            className="font-mono"
                            value={code}
                            onChange={(e) => setCode(e.target.value)}
                            disabled={isPending}
                            required
                        />
                        </div>
                        {error && (
                        <Alert variant="destructive">
                            <AlertTitle>Authentication Failed</AlertTitle>
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                        )}
                        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
                        {isPending ? (
                            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                        ) : (
                            'Continue'
                        )}
                        </Button>
                    </form>
                 )}
              </div>
            </CardContent>
          </Card>
          <footer className="py-4 mt-4 text-center text-sm text-muted-foreground">
            <p>MADE BY S1 BATCH FOR CEP.</p>
          </footer>
        </div>
    </main>
  );
}
