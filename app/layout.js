import "./globals.css";

export const metadata = { title: "Registro de actividades" };

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
