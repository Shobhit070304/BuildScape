import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { getSiteUrl, SITE_CONFIG } from "@/lib/site";
import { serializeStructuredData } from "@/lib/structuredData";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "BuildScape — Build Real Production Software",
    template: "%s | BuildScape",
  },
  description: SITE_CONFIG.description,
  keywords: SITE_CONFIG.keywords,
  authors: [{ name: "BuildScape Team" }],
  creator: "BuildScape",
  publisher: "BuildScape",
  alternates: {
    canonical: "./",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    title: "BuildScape — Build Real Production Software",
    description: SITE_CONFIG.description,
    siteName: "BuildScape",
    images: [
      {
        url: "/apple-touch-icon.png",
        width: 180,
        height: 180,
        alt: "BuildScape — Build Real Production Software",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "BuildScape — Build Real Production Software",
    description: SITE_CONFIG.description,
    creator: "@buildscape",
    images: ["/apple-touch-icon.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
    shortcut: ["/favicon.ico"],
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const rootJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        url: siteUrl,
        name: "BuildScape",
        description: SITE_CONFIG.description,
        inLanguage: "en-US",
      },
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: "BuildScape",
        url: siteUrl,
        logo: `${siteUrl}/icon.svg`,
        sameAs: [SITE_CONFIG.links.github],
      },
    ],
  };

  return (
    <html
      lang="en"
      suppressHydrationWarning
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeStructuredData(rootJsonLd) }}
        />
      </head>
      <body className="bg-[#0F172A] text-slate-100 font-sans antialiased selection:bg-indigo-500/30 selection:text-indigo-200 min-h-screen">
        {/* Subtle film grain */}
        <div
          className="pointer-events-none fixed inset-0 z-50 opacity-[0.015] bg-grain"
          aria-hidden="true"
        />
        <Providers>{children}</Providers>
        <Analytics />
      </body>
    </html>
  );
}
