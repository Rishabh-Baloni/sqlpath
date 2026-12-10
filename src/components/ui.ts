/** Class recipes shared by every page. Colours are the design tokens in globals.css. */

/* One button size everywhere: 36px, 44px on touch screens. */
export const button =
  'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-md border px-4 text-sm font-medium transition-colors duration-100 disabled:cursor-not-allowed disabled:opacity-45 md:min-h-9';
/** Secondary action. */
export const plain = `${button} border-line bg-paper text-ink hover:border-outline hover:bg-low`;
/** The one thing to do next. At most one per view. */
export const primary = `${button} border-brand bg-brand text-on-brand hover:border-brand-hover hover:bg-brand-hover`;
/** Optional actions that should not compete. */
export const quiet = `${button} border-transparent text-soft hover:bg-mid hover:text-ink`;
export const danger = `${button} border-bad bg-paper text-bad hover:bg-bad-bg hover:text-bad-ink`;
export const link = 'text-brand underline decoration-brand/30 underline-offset-4 hover:decoration-current';
export const muted = 'text-soft';
export const rule = 'border-line';
export const code = 'overflow-auto whitespace-pre-wrap break-words rounded-md border border-line bg-low p-3 font-mono text-[13px] leading-5';
/** A panel with a hairline border. Use sparingly; never nest them. */
export const card = 'rounded-lg border border-line bg-paper';
export const field = 'min-h-11 rounded-md border border-outline bg-paper px-3 text-sm text-ink md:min-h-9';
/** Section heading. */
export const heading = 'font-heading text-lg font-semibold';
/** The mono line above a page title. */
export const eyebrow = 'font-mono text-xs text-brand';
/** A readable column; the standard page frame. */
export const page = 'mx-auto w-full max-w-[940px] space-y-8 px-4 py-6 md:px-8 md:py-10';
export const title = 'font-heading text-[28px] font-bold leading-[34px] tracking-tight md:text-[40px] md:leading-[46px]';
/** Small tags: concepts, difficulty. */
export const tag = 'inline-flex items-center whitespace-nowrap rounded-sm border border-line bg-paper px-1.5 py-0.5 font-mono text-[11px] text-soft';
