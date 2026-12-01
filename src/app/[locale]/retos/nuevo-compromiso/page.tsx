import { Suspense } from 'react';
import NuevoCompromiso from '@/components/retos/NuevoCompromiso';

export default function NuevoCompromisoPage() {
  return (
    <Suspense fallback={null}>
      <NuevoCompromiso />
    </Suspense>
  );
}
