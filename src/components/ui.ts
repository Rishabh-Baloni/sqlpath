/** Class recipes shared by every page. Colours come from the theme variables in globals.css. */

/* One button size everywhere: 40px (44px on touch screens). */
export const button =
  'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-4 text-sm font-semibold transition-colors duration-100 disabled:cursor-not-allowed disabled:opacity-40 md:min-h-10';
/** Secondary action. */
export const plain = `${button} border-gray-300 bg-white text-gray-900 hover:border-gray-400 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 dark:hover:border-gray-600 dark:hover:bg-gray-800`;
/** The one thing to do next. At most one per view. */
export const primary = `${button} border-transparent bg-blue-700 text-white hover:bg-blue-800 dark:bg-blue-400 dark:text-blue-950 dark:hover:bg-blue-300`;
/** Optional actions that should not compete. */
export const quiet = `${button} border-transparent text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800`;
export const link =
  'text-blue-700 underline decoration-blue-700/30 underline-offset-4 hover:decoration-current dark:text-blue-300 dark:decoration-blue-300/30';
export const muted = 'text-gray-600 dark:text-gray-400';
export const rule = 'border-gray-200 dark:border-gray-800';
export const code = 'overflow-auto whitespace-pre-wrap break-words rounded-lg bg-gray-100 p-4 font-mono text-[13px] leading-6 dark:bg-gray-800/70';
/** A panel with a hairline border. Use sparingly; never nest them. */
export const card = 'rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900';
/** Form controls need a boundary that is easy to see (3:1). */
export const field =
  'min-h-11 rounded-lg border border-gray-500 bg-white px-3 text-sm text-gray-900 md:min-h-10 dark:border-gray-500 dark:bg-gray-900 dark:text-gray-100';
export const heading = 'font-heading text-base font-semibold';
/** A readable single column; the standard page frame. */
export const page = 'mx-auto w-full max-w-3xl space-y-8 px-4 py-6 text-sm md:px-6 md:py-10';
export const title = 'font-heading text-2xl font-bold tracking-tight md:text-3xl';
