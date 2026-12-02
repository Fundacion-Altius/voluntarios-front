import { Suspense } from 'react';
import { headers } from 'next/headers';
import { LoginForm } from './LoginForm';
import { oauthFromEnv } from '@/lib/oauthFromEnv';
import { parseTenantSlugFromHost } from '@/lib/tenantHost';
import { orgNameForTenantSlug } from './loginTenantBrand';

export default function LoginPage() {
  const oauth = oauthFromEnv();
  const host = headers().get('x-forwarded-host') || headers().get('host');
  const { slug } = parseTenantSlugFromHost(host);
  const initialOrgName = orgNameForTenantSlug(slug);
  return (
    <Suspense>
      <LoginForm
        hasGoogle={false}
        hasAzure={oauth.azure}
        initialOrgName={initialOrgName}
        initialTenantSlug={slug}
      />
    </Suspense>
  );
}
