import { auth, authConfigured, signIn } from '@/auth';
import { redirect } from 'next/navigation';
import { ArrowRight, ShieldCheck, ExternalLink } from 'lucide-react';
import Brand from '@/components/brand';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { isVatsimSession } from '@/lib/auth-policy';

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (process.env.AUTH_SECRET) {
    const session = await auth();
    if (isVatsimSession(session)) redirect('/');
  }
  const { error } = await searchParams;
  async function login() {
    'use server';
    if (!authConfigured) redirect('/login?error=Configuration');
    await signIn('vatsim', { redirectTo: '/' });
  }
  return <main className="flex min-h-dvh flex-col">
    <div className="p-6"><Brand className="h-14" /></div>
    <section className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-5 px-6 py-10 text-center">
      <div className="flex size-16 items-center justify-center rounded-xl border bg-card"><ShieldCheck className="size-7" strokeWidth={1.6} /></div>
      <h1 className="text-4xl font-bold tracking-tight text-balance">Your Copenhagen FIR workspace.</h1>
      <p className="text-muted-foreground">Airport information, charts and controller references. One place to prepare. One place to control.</p>
      <form action={login} className="w-full"><Button size="lg" className="h-12 w-full justify-between px-5 text-base" disabled={!authConfigured}>Continue with VATSIM <ArrowRight className="size-5" /></Button></form>
      {error && <Alert variant="destructive" role="alert" className="text-left"><AlertDescription>{error === 'Configuration' ? 'VATSIM authentication is not configured yet.' : 'Sign-in could not be completed. Please try again with your VATSIM account.'}</AlertDescription></Alert>}
      {!authConfigured && <Alert className="text-left"><AlertDescription>VATSIM sign-in is not configured. The site owner must add the OAuth client credentials and authentication secret. Workspace access remains locked.</AlertDescription></Alert>}
      <p className="flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck className="size-4" /> Secure VATSIM authentication · Members only</p>
      <Button variant="link" size="sm" asChild><a href="https://vatsim.net" target="_blank" rel="noreferrer">About VATSIM <ExternalLink data-icon="inline-end" /></a></Button>
    </section>
    <footer className="flex flex-wrap justify-between gap-2 border-t px-6 py-5 text-xs text-muted-foreground"><span>EKDK · VATSIM Denmark</span><span>For flight simulation only. Not for real-world navigation.</span></footer>
  </main>;
}
