const createNextIntlPlugin = require('next-intl/plugin');

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

/** @type {import('next').NextConfig} */
const nextConfig = {
    async redirects() {
        return [
            {
                source: "/:locale(es|ca)/portal/proyectos/mensajes/:path*",
                destination: "/:locale/portal/mensajes/:path*",
                permanent: true,
            },
        ];
    },
    async rewrites() {
        // Browser getApiBaseUrl() is same-origin; /uploads lives on the API.
        // Without this rewrite, <video src="/uploads/..."> gets Next 404 HTML → black player.
        return [
            {
                source: '/uploads/:path*',
                destination: `${API_URL}/uploads/:path*`,
            },
        ];
    },
    async headers() {
        return [
            {
                source: "/api/:path*",
                headers: [
                    { key: "Access-Control-Allow-Credentials", value: "true" },
                    { key: "Access-Control-Allow-Origin", value: "*" },
                    { key: "Access-Control-Allow-Methods", value: "GET,DELETE,PATCH,POST,PUT" },
                    { key: "Access-Control-Allow-Headers", value: "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version" },
                ]
            }
        ]
    },
}

module.exports = withNextIntl(nextConfig);
