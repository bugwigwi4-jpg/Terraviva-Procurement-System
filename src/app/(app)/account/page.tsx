import PageHeader from '@/components/page-header';
import AccountForms from './account-forms';
import TwoFactor from './two-factor';
import Signature from './signature';
import StaffDetails from './staff-details';
import { signOut } from '@/app/actions';
import { getContext } from '@/lib/auth';
import { ROLE_LABELS } from '@/lib/constants';

export default async function AccountPage() {
  const ctx = (await getContext())!;
  return (
    <>
      <PageHeader title="My account" subtitle={`${ctx.profile?.email} · ${ctx.roles.map((r) => ROLE_LABELS[r] ?? r).join(', ')}`} />
      <StaffDetails userId={ctx.user.id} avatarPath={ctx.profile?.avatar_path ?? null} staffCode={ctx.profile?.staff_code ?? null} dateJoined={ctx.profile?.date_joined ?? null} emergency={ctx.profile?.emergency_contact ?? null} />
      <AccountForms userId={ctx.user.id} fullName={ctx.profile?.full_name ?? ''} phone={ctx.profile?.phone ?? ''} jobTitle={ctx.profile?.job_title ?? ''} />
      <Signature userId={ctx.user.id} />
      <TwoFactor />
      <form action={signOut} className="mt-8"><button className="btn btn-ghost">Sign out</button></form>
    </>
  );
}
