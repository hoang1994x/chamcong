import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), '');
    const clientEnv: Record<string, string> = {};
    for (const key of Object.keys(env)) {
        if (key.startsWith('REACT_APP_') || key === 'NODE_ENV') {
            clientEnv[key] = env[key];
        }
    }

    return {
        plugins: [
            react({
                include: /\.(jsx|js|tsx|ts)$/,
            }),
            tailwindcss(),
        ],
        resolve: {
            alias: {
                '@': path.resolve(process.cwd(), 'src'),
            },
        },
        define: {
            'process.env': clientEnv,
        },
        envPrefix: ['VITE_', 'REACT_APP_'],
        server: {
            port: 3002,
            open: false,
            fs: { allow: ['..'] },
        },
        preview: {
            port: 3002,
        },
        build: {
            outDir: 'build',
            chunkSizeWarningLimit: 1000,
            rollupOptions: {
                output: {
                    manualChunks(id) {
                        if (id.includes('node_modules')) {
                            if (id.includes('react') || id.includes('redux') || id.includes('@tanstack')) {
                                return 'vendor-react';
                            }
                            if (id.includes('radix-ui') || id.includes('lucide-react') || id.includes('cmdk')) {
                                return 'vendor-ui';
                            }
                            if (id.includes('date-fns') || id.includes('dayjs')) {
                                return 'vendor-date';
                            }
                            return 'vendor-others';
                        }
                    },
                },
            },
        },
    };
});

