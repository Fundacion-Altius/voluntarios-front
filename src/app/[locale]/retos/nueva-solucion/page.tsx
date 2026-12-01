import { Suspense } from 'react';
import NuevaSolucion from '@/components/retos/NuevaSolucion';

export default function NuevaSolucionPage() {
  return (
    <Suspense fallback={null}>
      <NuevaSolucion />
    </Suspense>
  );
}
