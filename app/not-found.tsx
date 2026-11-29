import Link from 'next/link';
import {FileSpreadsheet} from 'lucide-react';

export default function NotFound() {
  return (
    <main className="min-h-screen flex items-center justify-center px-6 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <div className="max-w-sm w-full text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 flex items-center justify-center mx-auto">
          <FileSpreadsheet className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="font-display font-bold text-xl tracking-tight">
          Page not found
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          The requested path does not exist in TallySheet. Return to your active spreadsheet.
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium transition-colors"
          >
            Open TallySheet
          </Link>
        </div>
      </div>
    </main>
  );
}
