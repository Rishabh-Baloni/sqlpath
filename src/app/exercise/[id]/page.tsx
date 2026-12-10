import { notFound } from 'next/navigation';
import { ExerciseRoute } from '../../../components/routes';
import { EXERCISES } from '../../../content';

export const metadata = { title: 'Exercise' };

export const dynamicParams = false;
export const generateStaticParams = () => EXERCISES.map((e) => ({ id: e.id }));

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!EXERCISES.some((e) => e.id === id)) notFound();
  return <ExerciseRoute id={id} />;
}
