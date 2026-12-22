import {
  GuestNotice,
  GuestSessionBoundary,
} from "@/components/web/GuestNotice";
import type { Metadata, Viewport } from "next";
import { Neuton, Work_Sans } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import { ScrollbarBehavior } from "@/components/web/ScrollbarBehavior";
import { cn } from "@/lib/utils";
import { ThemeProvider } from "@/components/ui/theme-provider";
import { ConvexClientProvider } from "@/components/web/ConvexClientProvider";
import { AuthoringExitProvider } from "@/components/web/AuthoringExitProvider";
import { Toaster } from "@/components/ui/sonner";
import { SITE_NAME, SITE_DESCRIPTION, getSiteUrl } from "@/lib/constants/seo";

/**
 * Three-family system: Work Sans is the product voice across the app and the
 * published body; Neuton is the published accent, used only for post headings
 * (reader and Review titles plus in-body H2-H6); JetBrainsMono Nerd Font Propo
 * is the code face, carrying author-entered Nerd symbols and calt ligatures.
 * It is not preloaded, so pages without code never fetch its 1.1 MB WOFF2.
 */
const workSans = Work_Sans({
  subsets: ["latin"],
  variable: "--font-work-sans",
});

const neuton = Neuton({
  subsets: ["latin"],
  variable: "--font-neuton",
  weight: ["400", "700"],
});

const codeFont = localFont({
  src: "./fonts/JetBrainsMonoNerdFontPropo-Regular.woff2",
  variable: "--font-jetbrains-propo",
  display: "swap",
  weight: "400",
  preload: false,
  fallback: ["JetBrains Mono", "ui-monospace", "monospace"],
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    template: `%s | ${SITE_NAME}`,
    default: SITE_NAME,
  },
  description: SITE_DESCRIPTION,
  keywords: ["blog", "writing", "stories", "ideas", "community"],
  openGraph: {
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    type: "website",
    siteName: SITE_NAME,
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  interactiveWidget: "resizes-content",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={cn(
        "font-sans",
        workSans.variable,
        neuton.variable,
        codeFont.variable,
      )}
      suppressHydrationWarning
    >
      <body className="antialiased">
        <ScrollbarBehavior />
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <ConvexClientProvider>
            <GuestNotice>
              <AuthoringExitProvider>
                <GuestSessionBoundary>{children}</GuestSessionBoundary>
              </AuthoringExitProvider>
            </GuestNotice>
          </ConvexClientProvider>
          <Toaster closeButton />
        </ThemeProvider>
      </body>
    </html>
  );
}
