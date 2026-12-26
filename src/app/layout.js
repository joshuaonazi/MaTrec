import './globals.css';
import AuthProvider from '@/components/AuthProvider';

export const metadata = {
  title: 'Materials Portal',
  description: 'Materials tracking and reconciliation',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}