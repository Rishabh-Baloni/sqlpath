import type { Metadata, Viewport } from 'next';
import Providers from '../components/providers';
import Shell from '../components/Shell';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'SQLPath', template: '%s · SQLPath' },
  applicationName: 'SQLPath',
  description: 'SQLPath: a self-paced SQL learning platform that runs in your browser',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* eslint-disable-next-line @next/next/no-sync-scripts -- must run before first paint */}
        <script src="/theme-init.js" />
      </head>
      <body className="antialiased">
        <Providers>
          <Shell>{children}</Shell>
        </Providers>
      </body>
    </html>
  );
}
