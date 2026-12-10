'use client';

import { useState } from 'react';
import { AREAS, type AreaId } from '../content/curriculum';
import { Icon } from './icons';
import { field } from './ui';

const OPTIONS: { id: AreaId | ''; title: string }[] = [{ id: '', title: 'All topics' }, ...AREAS];

/** A dropdown that narrows its options as you type (the ARIA combobox pattern). */
export default function TopicPicker({ value, onChange }: { value: AreaId | ''; onChange: (value: AreaId | '') => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const matches = OPTIONS.filter((o) => o.title.toLowerCase().includes(query.trim().toLowerCase()));
  const selected = OPTIONS.find((o) => o.id === value)!.title;

  const show = () => {
    setQuery('');
    setActive(Math.max(0, OPTIONS.findIndex((o) => o.id === value)));
    setOpen(true);
  };
  const choose = (id: AreaId | '') => {
    onChange(id);
    setOpen(false);
  };

  return (
    <div className="relative w-full sm:w-56">
      <input
        role="combobox"
        aria-label="Topic"
        aria-expanded={open}
        aria-controls="topic-options"
        aria-autocomplete="list"
        aria-activedescendant={open && matches[active] ? `topic-${matches[active].id || 'all'}` : undefined}
        autoComplete="off"
        value={open ? query : selected}
        placeholder="Type to find a topic"
        className={`w-full cursor-pointer pr-8 ${field}`}
        onClick={() => !open && show()}
        onBlur={() => setOpen(false)}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!open) return show();
            const step = e.key === 'ArrowDown' ? 1 : -1;
            if (matches.length) setActive((active + step + matches.length) % matches.length);
          } else if (e.key === 'Enter' && open && matches[active]) {
            e.preventDefault();
            choose(matches[active].id);
          } else if (e.key === 'Escape') {
            setOpen(false);
          }
        }}
      />
      <Icon name="chevronRight" size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rotate-90 text-soft" />
      <ul
        id="topic-options"
        role="listbox"
        aria-label="Topics"
        hidden={!open}
        className="absolute z-20 mt-1 max-h-80 w-full min-w-56 overflow-auto rounded-md border border-line bg-paper py-1 shadow-lift"
      >
        {matches.map((o, i) => (
          <li
            key={o.id || 'all'}
            id={`topic-${o.id || 'all'}`}
            role="option"
            aria-selected={o.id === value}
            // Keep focus in the box, so the click lands before the list closes.
            onMouseDown={(e) => e.preventDefault()}
            onMouseEnter={() => setActive(i)}
            onClick={() => choose(o.id)}
            className={`flex min-h-11 cursor-pointer items-center px-3 text-sm md:min-h-8 ${i === active ? 'bg-low text-brand' : ''} ${o.id === value ? 'font-semibold' : ''}`}
          >
            {o.title}
          </li>
        ))}
        {!matches.length && <li className="px-3 py-2 text-sm text-soft">No topic matches.</li>}
      </ul>
    </div>
  );
}
