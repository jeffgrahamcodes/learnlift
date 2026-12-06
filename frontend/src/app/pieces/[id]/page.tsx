import PieceView from '@/components/PieceView';

export default async function PiecePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PieceView key={id} pieceId={id} />;
}
