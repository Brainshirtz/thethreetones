import { redirect } from '@tanstack/react-router';
import { supabase } from '@/integrations/supabase/client';

export async function requireApprovedAccount(userId: string) {
  const { data, error } = await supabase.from('account_approvals').select('status').eq('user_id', userId).maybeSingle();
  if (error) throw new Error('Kon je accountstatus niet controleren. Probeer opnieuw.');
  if (data?.status !== 'approved') throw redirect({ to: '/account-status' });
  const role = await supabase.rpc('has_role', { _user_id: userId, _role: 'admin' });
  if (role.error) throw new Error('Kon je toegangsrechten niet controleren.');
  return { isAdmin: role.data === true };
}