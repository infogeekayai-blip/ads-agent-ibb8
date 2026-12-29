import "./globals.css";

export const metadata = { title: "FPT Ads Agent" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
