import { notFound } from 'next/navigation';
import { LessonRoute } from '../../../components/routes';
import { UNITS } from '../../../content';

export const dynamicParams = false;
export const generateStaticParams = () => UNITS.map((u) => ({ unit: u.id }));

export async function generateMetadata({ params }: { params: Promise<{ unit: string }> }) {
  const { unit } = await params;
  return { title: UNITS.find((u) => u.id === unit)?.title };
}

export default async function Page({ params }: { params: Promise<{ unit: string }> }) {
  const { unit } = await params;
  if (!UNITS.some((u) => u.id === unit)) notFound();
  return <LessonRoute id={unit} />;
}
