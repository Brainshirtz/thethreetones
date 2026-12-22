import { createFileRoute, redirect, useNavigate, useRouter } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';

export const Route = createFileRoute('/_authenticated/account-status')({
  head: () => ({ meta: [
    { title: 'Accountgoedkeuring — Threetones' },
    { name: 'description', content: 'Bekijk de goedkeuring van je Threetones-account.' },
    { property: 'og:title', content: 'Accountgoedkeuring — Threetones' },
    { property: 'og:description', content: 'Nieuwe accounts wachten op goedkeuring door de beheerder.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  beforeLoad: async ({ context }) => {
    const { data, error } = await supabase.from('account_approvals').select('status').eq('user_id', context.user.id).maybeSingle();
    if (error) throw new Error('Kon je accountstatus niet laden. Probeer opnieuw.');
    if (data?.status === 'approved') throw redirect({ to: '/band' });
    return { approvalStatus: data?.status ?? 'pending' };
  },
  component: AccountStatusPage,
});

function AccountStatusPage() {
  const { approvalStatus } = Route.useRouteContext();
  const router = useRouter();
  const qc = useQueryClient();
  const navigate = useNavigate();
  async function logout() {
    await qc.cancelQueries(); qc.clear();
    await supabase.auth.signOut();
    await navigate({ to: '/auth', replace: true });
  }
  return <main className="flex min-h-screen items-center justify-center px-4">
    <section className="w-full max-w-md rounded-lg border border-border bg-card p-6">
      <p className="font-display text-lg text-primary">Threetones</p>
      <h1 className="mt-3 font-display text-4xl">{approvalStatus === 'rejected' ? 'Aanmelding afgewezen' : 'Wachten op goedkeuring'}</h1>
      <p className="mt-4 text-muted-foreground">{approvalStatus === 'rejected'
        ? 'De beheerder heeft je aanmelding afgewezen. Je hebt geen toegang tot de bandfuncties.'
        : 'Je account is aangemaakt en wacht op goedkeuring door de beheerder. Daarna kun je met een uitnodigingscode deelnemen aan een band.'}</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button onClick={() => router.invalidate()}>Status opnieuw controleren</Button>
        <Button variant="outline" onClick={logout}>Uitloggen</Button>
      </div>
    </section>
  </main>;
}