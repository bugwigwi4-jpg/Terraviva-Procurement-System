import { redirect } from 'next/navigation';
import PageHeader from '@/components/page-header';
import UserRow from './user-row';
import StaffAdmin from './staff-admin';
import { createClient } from '@/lib/supabase/server';
import { can, getContext } from '@/lib/auth';

export default async function UsersPage() {
  const ctx = (await getContext())!;
  if (!can(ctx.roles, 'admin')) redirect('/');
  const supabase = await createClient();
  const [profiles, roles, departments] = await Promise.all([
    supabase.from('profiles').select('*').order('is_active').order('created_at', { ascending: false }),
    supabase.from('user_roles').select('user_id, role'),
    supabase.from('departments').select('id, name').eq('is_active', true).order('name'),
  ]);
  const byUser = new Map<string, string[]>();
  (roles.data ?? []).forEach((r: any) => byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), r.role]));
  const waiting = (profiles.data ?? []).filter((p: any) => !p.is_active).length;

  return (
    <>
      <PageHeader title="Users and roles" subtitle={waiting ? `${waiting} account${waiting === 1 ? ' is' : 's are'} waiting for activation.` : 'Activate people, set their department and choose what they can do.'} />
      <div className="space-y-4">
        {(profiles.data ?? []).map((p: any) => (
          <div key={p.id} className="space-y-4">
            <UserRow profile={p} roles={byUser.get(p.id) ?? []} departments={departments.data ?? []} me={ctx.user.id} />
            <StaffAdmin id={p.id} staffCode={p.staff_code} dateJoined={p.date_joined} />
          </div>
        ))}
      </div>
    </>
  );
}
