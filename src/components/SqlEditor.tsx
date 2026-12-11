'use client';

import { closeCompletion, completionStatus } from '@codemirror/autocomplete';
import { SQLite, sql } from '@codemirror/lang-sql';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { Compartment, EditorState, Prec } from '@codemirror/state';
import { keymap, tooltips } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { basicSetup, EditorView } from 'codemirror';
import { useEffect, useRef, useLayoutEffect } from 'react';

// The colours are CSS variables, so one style serves both themes.
const HIGHLIGHT = HighlightStyle.define([
  { tag: tags.keyword, color: 'var(--syntax-keyword)', fontWeight: '600' },
  { tag: [tags.function(tags.variableName), tags.standard(tags.name), tags.typeName], color: 'var(--syntax-function)', fontWeight: '600' },
  { tag: [tags.string, tags.special(tags.string)], color: 'var(--syntax-string)' },
  { tag: [tags.number, tags.bool, tags.null], color: 'var(--syntax-number)' },
  { tag: tags.comment, color: 'var(--syntax-comment)', fontStyle: 'italic' },
]);

interface Props {
  value: string;
  onChange: (value: string) => void;
  onRun: () => void;
  onSubmit?: () => void;
  /** table name -> column names, for autocomplete */
  schema: Record<string, string[]>;
}

export default function SqlEditor({ value, onChange, onRun, onSubmit, schema }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const handlers = useRef({ onChange, onRun, onSubmit });
  const language = useRef(new Compartment());
  const initialValue = useRef(value);

  // Before the next keypress can arrive, not at some point after the screen has changed.
  useLayoutEffect(() => {
    handlers.current = { onChange, onRun, onSubmit };
  });

  useEffect(() => {
    const editor = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: initialValue.current,
        extensions: [
          Prec.highest(
            keymap.of([
              { key: 'Mod-Enter', run: () => (handlers.current.onRun(), true) },
              { key: 'Mod-Shift-Enter', run: () => (handlers.current.onSubmit?.(), true) },
            ]),
          ),
          // Tab is deliberately not captured, so keyboard users can leave the editor.
          basicSetup,
          language.current.of(sql({ dialect: SQLite })),
          syntaxHighlighting(HIGHLIGHT),
          EditorView.lineWrapping,
          // Suggestions must never cover the buttons above the editor.
          tooltips({
            tooltipSpace: (v) => ({
              top: v.dom.getBoundingClientRect().top,
              left: 0,
              right: document.documentElement.clientWidth,
              // On narrow screens the run controls occupy the bottom edge.
              bottom: window.innerHeight - (window.matchMedia('(min-width: 1024px)').matches ? 0 : 72),
            }),
          }),
          EditorView.contentAttributes.of({ 'aria-label': 'SQL query' }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) handlers.current.onChange(update.state.doc.toString());
            // Completions are computed late and could otherwise open after focus has left the editor.
            if (!update.view.hasFocus && completionStatus(update.state) !== null) {
              setTimeout(() => {
                if (!update.view.hasFocus) closeCompletion(update.view);
              });
            }
          }),
        ],
      }),
    });
    view.current = editor;
    return () => editor.destroy();
  }, []);

  useEffect(() => {
    view.current?.dispatch({ effects: language.current.reconfigure(sql({ dialect: SQLite, schema })) });
  }, [schema]);

  useEffect(() => {
    const editor = view.current;
    if (editor && editor.state.doc.toString() !== value) {
      editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: value } });
    }
  }, [value]);

  return <div ref={host} className="sql-editor min-h-48 border-b border-line" />;
}
