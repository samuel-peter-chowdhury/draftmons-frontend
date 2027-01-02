import { DraftmonsLogo } from '@/components';

export default function Loading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div role="status">
        <DraftmonsLogo className="size-12 animate-pulse motion-reduce:animate-none" />
        <span className="sr-only">Loading</span>
      </div>
    </div>
  );
}
