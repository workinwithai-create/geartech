import './globals.css';

export const metadata = {
  title: 'GearTech · Pipe Dreams Studio',
  description: 'An AI gear technician that knows your actual equipment and shows you how to wire it.',
};
export const viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
