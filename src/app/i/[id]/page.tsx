import { Suspense } from 'react';
import { WorkflowImportView } from '@/components/WorkflowImportView';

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
