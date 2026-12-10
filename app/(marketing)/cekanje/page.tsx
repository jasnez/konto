import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Lista čekanja — Konto',
  description: 'Konto je trenutno u zatvorenom testiranju i za sada ne prima nove korisnike.',
};

/**
 * Placeholder waiting-list page for closed-beta gating.
 *
 * The /prijava and /registracija forms link here when ENABLE_INVITES=true
 * and the user doesn't have a code yet. A future iteration replaces this
 * stub with a real form that writes to a `waiting_list` table.
 */
export default function CekanjePage() {
  return (
    <div className="mx-auto max-w-xl space-y-6 px-4 py-10 sm:py-16">
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold sm:text-3xl">Lista čekanja</h1>
        <p className="text-sm text-muted-foreground sm:text-base">
          Konto je trenutno u zatvorenom testiranju i za sada ne prima nove korisnike. Otvorit ćemo
          se kad budemo sigurni da aplikacija stoji na svojim nogama.
        </p>
      </div>
      <div className="text-sm">
        <Link href="/" className="text-primary underline underline-offset-4">
          ← Nazad na početnu
        </Link>
      </div>
    </div>
  );
}
