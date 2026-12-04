import localFont from "next/font/local";

/*
 * Tipografía de la aplicación, alojada en el proyecto (licencia SIL OFL 1.1, ver los .txt de esta carpeta): así la compilación
 * no depende de descargarla de Google Fonts.
 *  · Display: Playfair Display (serif de alto contraste). Los titulares van en cursiva, MAYÚSCULAS y negrita (`.headline`).
 *    Es la alternativa libre a The Seasons: para cambiarla, basta con sustituir los archivos de `fontDisplay`.
 *  · Texto e interfaz: IBM Plex Sans, que también pone los detalles junto a los titulares (`.headline-detail`).
 * Origen: paquetes Fontsource @fontsource-variable/playfair-display@5.3.0 y @fontsource/ibm-plex-sans@5.1.0.
 */
export const fontDisplay = localFont({
  src: [
    { path: "./playfair-display-latin-wght-normal.woff2", weight: "400 900", style: "normal" },
    { path: "./playfair-display-latin-wght-italic.woff2", weight: "400 900", style: "italic" },
  ],
  variable: "--font-display",
  display: "swap",
  fallback: ["Georgia", "serif"],
});

export const fontSans = localFont({
  src: [
    { path: "./ibm-plex-sans-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./ibm-plex-sans-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./ibm-plex-sans-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-sans",
  display: "swap",
  fallback: ["system-ui", "sans-serif"],
});
