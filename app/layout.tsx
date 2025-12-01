import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Dictation Daily',
  description: 'Master the art of listening with AI-powered dictation practice.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
