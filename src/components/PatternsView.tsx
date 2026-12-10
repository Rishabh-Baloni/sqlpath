'use client';

import Link from 'next/link';
import { CONTENT } from '../content';
import { CONCEPTS } from '../content/curriculum';
import { PATTERNS } from '../content/patterns';
import { unitNeeds } from '../learning/prerequisites';
import { card, link, muted } from './ui';

export default function PatternsView() {
  const unit = (id: string) => CONTENT.units.find((u) => u.id === id)!;
  const exercise = (id: string) => CONTENT.exercises.find((e) => e.id === id)!;

  return (
    <div className="mx-auto w-full max-w-[1100px] space-y-5 p-4 text-sm md:p-6">
      <div>
        <h2 className="font-heading text-xl font-bold tracking-tight md:text-2xl">Pattern Library</h2>
        <p className={muted}>
          Problem shapes that come up often, and how to spot them. Worked examples and common mistakes are in the linked lessons. Mastery challenges and
          retention checks are not listed here.
        </p>
      </div>
      <nav aria-label="Patterns">
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {PATTERNS.map((p) => (
            <li key={p.id}>
              <a className={link} href={`#${p.id}`}>
                {p.name}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {PATTERNS.map((p) => {
        const needs = unitNeeds(unit(p.unit));
        return (
          <section key={p.id} id={p.id} aria-label={p.name} className={`${card} space-y-1 p-4`}>
            <h3 className="font-heading text-base font-semibold">{p.name}</h3>
            <p>{p.solves}</p>
            <p>
              <span className="font-medium">Recognise it by:</span> {p.recognise.join('; ')}.
            </p>
            <p>
              <span className="font-medium">Techniques:</span> {p.techniques}
            </p>
            {needs.length > 0 && (
              <p>
                <span className="font-medium">Builds on:</span> {needs.map((c) => CONCEPTS[c]).join(', ')}.
              </p>
            )}
            <p>
              <span className="font-medium">Worked example and mistakes:</span>{' '}
              <Link className={link} href={`/learn/${p.unit}/`}>
                {unit(p.unit).title}
              </Link>
            </p>
            <p>
              <span className="font-medium">Practice:</span>{' '}
              {p.practice.map((id, i) => (
                <span key={id}>
                  {i > 0 && ', '}
                  <Link className={link} href={`/exercise/${id}/`}>
                    {exercise(id).title}
                  </Link>
                </span>
              ))}
            </p>
          </section>
        );
      })}
    </div>
  );
}
