import type { Metadata } from 'next';
import '@fontsource-variable/geist';
import './styles.css';
import './selling.css';
import './channels.css';
import './adoption.css';
import './valuation.css';
export const metadata: Metadata = {
  title: 'Card Commerce · Retail workspace',
  description: 'Manage a trading card store’s inventory, team and counter sales.',
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
