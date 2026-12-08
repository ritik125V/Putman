import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Storage',
  robots: { index: false, follow: false },
};

export default function StorageLayout({ children }: { children: React.ReactNode }) {
  return children;
}
