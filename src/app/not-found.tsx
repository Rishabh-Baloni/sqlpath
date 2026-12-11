import Link from 'next/link';
import { StateCard } from '../components/blocks';
import { plain, primary } from '../components/ui';

export const metadata = { title: 'Page not found' };

/** Exported as 404.html, which static hosts serve for any unknown address. */
export default function NotFound() {
  return (
    <StateCard
      title="Page not found"
      actions={
        <>
          <Link className={primary} href="/">
            Go home
          </Link>
          <Link className={plain} href="/learn/">
            Open the Learning Path
          </Link>
        </>
      }
    >
      <p>There is nothing at this address. It may have been mistyped, or the page may have moved.</p>
    </StateCard>
  );
}
