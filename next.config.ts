import createNextIntlPlugin from "next-intl/plugin";
import type { NextConfig } from "next";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const FIREBASE_PROJECT_ID =
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "nextflix-167c6";

const nextConfig: NextConfig = {
  sassOptions: {
    silenceDeprecations: ["legacy-js-api"],
  },
  // Sirve el handler de Firebase Auth desde nuestro propio dominio, para que
  // NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN pueda ser el dominio de la app. Así el
  // login con redirect no pierde la sesión por el bloqueo de almacenamiento
  // entre sitios (Chrome, Safari, Firefox).
  async rewrites() {
    return [
      {
        source: "/__/auth/:path*",
        destination: `https://${FIREBASE_PROJECT_ID}.firebaseapp.com/__/auth/:path*`,
      },
    ];
  },
};

export default withNextIntl(nextConfig);
