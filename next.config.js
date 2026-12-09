/** @type {import('next').NextConfig} */
// §357: las comprobaciones (comunes.sh) compilan en otra carpeta (NEXT_DIST_DIR=.next-pruebas) para no
// estropear la app encendida, que usa .next.
const nextConfig = { distDir: process.env.NEXT_DIST_DIR || '.next' }
module.exports = nextConfig
