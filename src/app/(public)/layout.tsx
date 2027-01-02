import { AmbientBackground, Toaster } from '@/components';

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AmbientBackground />
      <main className="min-h-screen">{children}</main>
      {/* The landing page toasts OAuth sign-in errors (?authError=) */}
      <Toaster />
    </>
  );
}
