/** Warm Atlas class recipes shared by every page. Colours come from the theme variables in globals.css. */
export const button =
  'inline-flex items-center justify-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors duration-100 disabled:cursor-not-allowed disabled:opacity-40';
export const plain = `${button} border-gray-400 bg-white text-gray-900 hover:bg-gray-100 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100 dark:hover:bg-gray-800`;
export const primary = `${button} border-blue-700 bg-blue-700 text-white hover:bg-blue-800 dark:border-blue-400 dark:bg-blue-400 dark:text-blue-950 dark:hover:bg-blue-300`;
export const link = 'text-blue-700 underline underline-offset-2 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300';
export const muted = 'text-gray-600 dark:text-gray-400';
export const rule = 'border-gray-200 dark:border-gray-800';
export const code = 'overflow-auto whitespace-pre-wrap break-words rounded-md bg-gray-100 p-3 font-mono text-xs dark:bg-gray-800/70';
/** A white (dark: raised) panel with a hairline border. */
export const card = 'rounded-lg border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900';
/** Form controls need a boundary that is easy to see (3:1). */
export const field =
  'rounded-md border border-gray-500 bg-white px-2 py-1.5 text-sm text-gray-900 dark:border-gray-500 dark:bg-gray-900 dark:text-gray-100';
export const heading = 'font-heading text-base font-semibold';
