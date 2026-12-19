import './globals.css';
import { Inter } from 'next/font/google';
import Nav from '@/components/Nav';
import PWAInstall from '@/components/PWAInstall';
import Link from 'next/link';
import { ThemeProvider } from '@/app/providers/ThemeProvider';

const inter = Inter({ subsets: ['latin'], display: 'swap' });

// Absolute address of the site. Messenger and other apps need it to find the preview image.
// Set NEXT_PUBLIC_SITE_URL to your real address (for example https://tsm2a.vercel.app).
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000');

const title = 'TSM 2A Academic Hub';
const description = 'Practice quizzes, class leaderboard, and study resources for TSM 2A.';

// Runs before the page is painted, so dark-mode students never see a light flash.
const themeScript = `try{var t=localStorage.getItem('tsm2a_theme');document.documentElement.setAttribute('data-theme',t==='dark'?'dark':'light')}catch(e){}`;

export const metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  openGraph: {
    title,
    description,
    siteName: title,
    type: 'website',
    locale: 'en_PH',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: title }],
  },
  twitter: {
    card: 'summary_large_image',
    title,
    description,
    images: ['/og-image.png'],
  },
  applicationName: 'TSM 2A Hub',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'TSM 2A Hub', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#102a43',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={inter.className} style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
        <ThemeProvider>
          <Nav />
          <main className="wrap" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            {children}
          </main>
          <footer style={{ textAlign: 'center', padding: '24px 18px', color: 'var(--muted)', fontSize: '.85rem', borderTop: '1px solid var(--line)', background: 'var(--paper)', zIndex: 10 }}>
            <div style={{ fontWeight: 800, color: 'var(--navy)', marginBottom: 6 }}>
              TSM 2A Academic Hub
            </div>
            <div style={{ textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 700 }}>
              Made by TSM 2A MAYOR
            </div>
            <div style={{ marginTop: 10 }}>
              <Link href="/help" style={{ color: 'var(--blue)', fontWeight: 700 }}>Help &amp; FAQ</Link>
              {' · '}
              <Link href="/suggest" style={{ color: 'var(--blue)', fontWeight: 700 }}>Suggestion box</Link>
            </div>
          </footer>
          <PWAInstall />
        </ThemeProvider>
      </body>
    </html>
  );
}
