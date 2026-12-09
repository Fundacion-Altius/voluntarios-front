import { Suspense } from 'react';
import { headers } from 'next/headers';
import { parseTenantSlugFromHost } from '@/lib/tenantHost';
import { orgNameForTenantSlug } from '../login/loginTenantBrand';
import { RegisterForm } from './RegisterForm';

export default function RegisterPage() {
  const host = headers().get('x-forwarded-host') || headers().get('host');
  const { slug } = parseTenantSlugFromHost(host);
  const tenantSlug = slug ?? undefined;
  const initialOrgName = orgNameForTenantSlug(slug);

  return (
    <Suspense>
      <RegisterForm initialOrgName={initialOrgName} initialTenantSlug={tenantSlug} />
    </Suspense>
  );
}
