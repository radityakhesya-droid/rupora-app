import type { Metadata, Viewport } from 'next';
import { Inter, Manrope, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { RuporaProvider } from '@/context/RuporaContext';
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister';
import { SplashScreen } from '@/components/SplashScreen';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope' });
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta' });

export const metadata: Metadata = {
  title: 'RUPORA — See the market. Understand your moves.',
  description: 'Trader portofolio dan pemantauan pasar keuangan Indonesia berbasis investasi.',
  manifest: '/manifest.json',
  applicationName: 'RUPORA',
  icons: {
    icon: [
      { url: '/icons/rupora-icon.png', sizes: '512x512', type: 'image/png' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    shortcut: '/icon-192.png',
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    title: 'RUPORA',
    statusBarStyle: 'black-translucent',
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#356DFF' },
    { media: '(prefers-color-scheme: dark)', color: '#0E1621' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${inter.variable} ${manrope.variable} ${jakarta.variable}`}>
      <body className="min-w-0 w-full max-w-full overflow-x-hidden antialiased selection:bg-[#EAF1FF] selection:text-[#356DFF]">
        <RuporaProvider>{children}</RuporaProvider>
        <SplashScreen />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}