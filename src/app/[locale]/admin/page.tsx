'use client';

import { useAuth } from '@/app/auth/useAuth';
import { useRouter } from '@/i18n/navigation';
import { staffLandingPath } from '@/lib/staffLanding';
import { useEffect } from 'react';
import { Skeleton } from '@/components/ui/skeleton';

export default function AdminPage() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.replace(staffLandingPath((user as { role?: string } | null)?.role));
    }
  }, [isLoading, isAuthenticated, user, router]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }

  return null;
}
