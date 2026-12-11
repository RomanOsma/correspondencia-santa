import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'La Correspondencia de Santa | Cartas y Respuestas del Polo Norte',
  description: 'Envía tu carta navideña a Santa Claus y recibe una respuesta oficial y mágica en tiempo real desde el Taller del Polo Norte.',
  keywords: ['Santa Claus', 'Navidad', 'Polo Norte', 'Carta a Santa', 'Correspondencia Navideña', 'Papá Noel'],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className="h-full">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800&family=Great+Vibes&family=Marcellus&family=Montserrat:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="h-full font-sans antialiased overflow-x-hidden">
        {children}
      </body>
    </html>
  );
}
