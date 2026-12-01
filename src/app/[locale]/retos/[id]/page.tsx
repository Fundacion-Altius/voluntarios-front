import DetalleReto from '@/components/retos/DetalleReto';

export default function RetoDetallePage({ params }: { params: { id: string } }) {
  return <DetalleReto retoId={params.id} />;
}
