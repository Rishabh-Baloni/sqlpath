'use client';

// Content holds bigints, which cannot pass from server to client components, so only ids do.
import { EXERCISES, UNITS } from '../content';
import ExerciseWorkspace from './ExerciseWorkspace';
import Lesson from './Lesson';

export function ExerciseRoute({ id }: { id: string }) {
  return <ExerciseWorkspace key={id} exercise={EXERCISES.find((e) => e.id === id)!} />;
}

export function LessonRoute({ id }: { id: string }) {
  return <Lesson key={id} unit={UNITS.find((u) => u.id === id)!} />;
}
