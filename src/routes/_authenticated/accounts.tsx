import { createFileRoute, Link, redirect } from '@tanstack/react-router';
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { requireApprovedAccount } from '@/lib/account-approval';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

const requests = queryOptions({
  queryKey: ['account-requests'],
  queryFn: async () => {
    const { data, error } = await supabase.rpc('list_account_requests');
    if (error) throw new Error('Kon aanmeldingen niet laden. Probeer opnieuw.');
    return data;
  },
});
export const Route = createFileRoute('/_authenticated/accounts')({
  head: () => ({ meta: [
    { title: 'Aanmeldingen beheren — Threetones' },
    { name: 'description', content: 'Keur nieuwe Threetones-accounts goed of wijs ze af.' },
    { property: 'og:title', content: 'Aanmeldingen beheren — Threetones' },
    { property: 'og:description', content: 'Beheer de toegang voor nieuwe accounts.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  beforeLoad: async ({ context }) => {
    const access = await requireApprovedAccount(context.user.id);
    if (!access.isAdmin) throw redirect({ to: '/band' });
    return access;
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(requests),
  errorComponent: () => <main className="p-8"><p>Kon aanmeldingen niet laden. Probeer de pagina opnieuw te openen.</p><Button asChild><Link to="/band">Mijn band</Link></Button></main>,
  notFoundComponent: () => <p className="p-8">Deze pagina bestaat niet.</p>,
  component: AccountsPage,
});
function AccountsPage() {
  const { data } = useSuspenseQuery(requests);
  const qc = useQueryClient();
  const review = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'approved' | 'rejected' }) => {
      const { error } = await supabase.rpc('review_account', { _user_id: id, _status: status });
      if (error) throw new Error('Beoordeling niet opgeslagen. Vernieuw de lijst en probeer opnieuw.');
    },
    onSuccess: async (_, input) => {
      toast.success(input.status === 'approved' ? 'Account goedgekeurd' : 'Aanmelding afgewezen');
      await qc.invalidateQueries({ queryKey: requests.queryKey });
    },
    onError: (error) => toast.error(error.message),
  });
  return <main className="mx-auto max-w-3xl px-4 py-8">
    <Button asChild variant="ghost"><Link to="/band">Mijn band</Link></Button>
    <h1 className="mt-6 font-display text-5xl">Aanmeldingen beheren</h1>
    <p className="mt-3 text-muted-foreground">Alleen jij kunt nieuwe accounts goedkeuren of afwijzen. Goedkeuring geeft toegang tot de app; voor jouw band blijft de uitnodigingscode nodig.</p>
    <Button className="mt-5" variant="outline" onClick={() => qc.invalidateQueries({ queryKey: requests.queryKey })}>Lijst vernieuwen</Button>
    {!data.length && <p className="mt-8 rounded-lg border border-border bg-card p-6">Geen openstaande aanmeldingen.</p>}
    <div className="mt-6 space-y-4">{data.map(request => <article key={request.user_id} className="rounded-lg border border-border bg-card p-5">
      <h2 className="break-words text-lg font-semibold">{request.display_name || 'Nieuw account'}</h2>
      <p className="break-all text-sm text-muted-foreground">{request.email}</p>
      <p className="mt-1 text-sm text-muted-foreground">Aangemeld: {new Date(request.created_at).toLocaleString('nl-NL')}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={review.isPending} onClick={() => review.mutate({ id: request.user_id, status: 'approved' })}>Goedkeuren</Button>
        <Button variant="outline" disabled={review.isPending} onClick={() => {
          if (confirm(`Aanmelding van ${request.display_name || request.email} afwijzen?`)) review.mutate({ id: request.user_id, status: 'rejected' });
        }}>Afwijzen</Button>
      </div>
    </article>)}</div>
    {data.length === 100 && <p className="mt-4 text-muted-foreground">De oudste 100 aanvragen worden getoond. Na beoordeling verschijnen de volgende aanvragen.</p>}
  </main>;
}