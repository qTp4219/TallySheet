import type {Metadata, Viewport} from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'TallySheet — Mobile-First Spreadsheet',
  description:
    'A fast, mobile-first vertical spreadsheet with one-tap formulas, contextual suggestions, and effortless formatting.',
  openGraph: {
    title: 'TallySheet — Mobile-First Spreadsheet',
    description:
      'A fast, mobile-first vertical spreadsheet with one-tap formulas, contextual suggestions, and effortless formatting.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'TallySheet — Mobile-First Spreadsheet',
    description:
      'A fast, mobile-first vertical spreadsheet with one-tap formulas, contextual suggestions, and effortless formatting.',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap"
        />
      </head>
      <body
        className="font-sans antialiased bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 selection:bg-teal-600/20 selection:text-teal-900 dark:selection:text-teal-200"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
