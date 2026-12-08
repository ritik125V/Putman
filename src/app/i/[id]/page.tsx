import { Suspense } from 'react';
import type { Metadata } from 'next';
import { WorkflowImportView } from '@/components/WorkflowImportView';

// Tiny import links carry encrypted, per-user workflows: never index them.
export const metadata: Metadata = {
  title: 'Import workflow',
  robots: { index: false, follow: false },
};

export default async function TinyImportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#09090b] text-xs text-neutral-400 font-mono">
          Resolving tiny workflow link...
        </div>
      }
    >
      <WorkflowImportView tinyId={id} />
    </Suspense>
  );
}
