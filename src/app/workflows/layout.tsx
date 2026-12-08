import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Workflows',
  description:
    'Build and run multi-step API workflows in your browser: chain requests, extract variables and carry cookies between steps. No account needed.',
  alternates: { canonical: '/workflows' },
};

export default function WorkflowsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
