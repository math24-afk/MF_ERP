import "./globals.css";
import React from "react";

export const metadata = {
  title: "Pâtisserie Production V0",
  description: "V0 beta – recettes, inventaire, simulation événement",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <div className="min-h-screen">{children}</div>
      </body>
    </html>
  );
}
