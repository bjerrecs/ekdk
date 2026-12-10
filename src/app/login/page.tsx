import { auth, authConfigured, signIn } from '@/auth';
import { redirect } from 'next/navigation';
import { ArrowRight, ShieldCheck, ExternalLink } from 'lucide-react';
import Brand from '@/components/brand';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
    <div className="px-6 pt-6 xl:px-8"><Brand className="h-12" /></div>
    <section className="flex flex-1 items-center justify-center px-4 py-10">
      <Card className="w-full max-w-md items-center gap-5 px-6 py-10 text-center sm:px-10">
        <div className="flex size-14 items-center justify-center rounded-full border bg-sunken text-ink-2"><ShieldCheck className="size-6" strokeWidth={1.75} /></div>
        <div className="flex flex-col gap-2">
          <h1 className="text-[1.75rem] leading-[2.125rem] font-medium tracking-[-0.022em] text-balance">Your Copenhagen FIR workspace.</h1>
          <p className="text-muted-foreground">Airport information, charts and controller references. One place to prepare. One place to control.</p>
        </div>
        <form action={login} className="w-full"><Button className="w-full justify-between px-5" disabled={!authConfigured}>Continue with VATSIM <ArrowRight /></Button></form>
        {error && <Alert variant="destructive" role="alert" className="text-left"><AlertDescription>{error === 'Configuration' ? 'VATSIM authentication is not configured yet.' : 'Sign-in could not be completed. Please try again with your VATSIM account.'}</AlertDescription></Alert>}
        {!authConfigured && <Alert className="text-left"><AlertDescription>VATSIM sign-in is not configured. The site owner must add the OAuth client credentials and authentication secret. Workspace access remains locked.</AlertDescription></Alert>}
        <p className="flex items-center gap-2 text-[0.78125rem] text-muted-foreground"><ShieldCheck className="size-4" /> Secure VATSIM authentication · Members only</p>
        <Button variant="link" size="sm" asChild><a href="https://vatsim.net" target="_blank" rel="noreferrer">About VATSIM <ExternalLink data-icon="inline-end" /></a></Button>
      </Card>
    </section>
    <footer className="flex flex-wrap justify-between gap-2 border-t px-6 py-5 text-[0.78125rem] text-muted-foreground xl:px-8"><span>EKDK · VATSIM Denmark</span><span>For flight simulation only. Not for real-world navigation.</span></footer>
  </main>;
}
