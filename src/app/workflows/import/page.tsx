import { Suspense } from 'react';
import { WorkflowImportView } from '@/components/WorkflowImportView';

export default function WorkflowImportPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#09090b] text-xs text-neutral-400 font-mono">
          Loading AI Agent Importer...
        </div>
      }
    >
      <WorkflowImportView />
    </Suspense>
  );
}
