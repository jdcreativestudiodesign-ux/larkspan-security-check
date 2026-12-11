import './globals.css';

export const metadata = {
  title: 'Larkspan Physio (demo)',
  description: 'Portfolio sample: an invented physiotherapy clinic used to show a website security check.',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
