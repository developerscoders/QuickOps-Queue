import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Toaster } from 'sonner';
import './globals.css';

export const metadata: Metadata = {
  title: 'QuickOps · Operations Queue',
  description:
    'Operations queue that routes requests to agents by skill and remaining capacity.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster
          theme="dark"
          position="bottom-right"
          toastOptions={{
            style: {
              background: '#111c31',
              border: '1px solid #2a3d5c',
              color: '#e9eef8',
            },
          }}
        />
      </body>
    </html>
  );
}
