import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import commonjs from 'vite-plugin-commonjs';
import { copyFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'fs';
import { join } from 'path';

const isDev = process.env.NODE_ENV !== 'production';

// Utility function to copy directory recursively
function copyDirSync(src, dest) {
  if (!existsSync(dest)) {
    mkdirSync(dest, { recursive: true });
  }

  const items = readdirSync(src);
  for (const item of items) {
    const srcPath = join(src, item);
    const destPath = join(dest, item);

    if (statSync(srcPath).isDirectory()) {
      copyDirSync(srcPath, destPath);
    } else {
      copyFileSync(srcPath, destPath);
    }
  }
}

// Plugin to copy sample Manifest resource files
function copySampleResourceFiles() {
  return {
    name: 'copy-lunchroom-manners',
    closeBundle() {
      if (!isDev) {
        const publicDir = resolve(__dirname, 'public');
        const outDir = resolve(__dirname, 'demo/dist');

        // Copy sample resources directories
        for (const name of ['lunchroom_manners', 'volleyball-for-boys']) {
          const srcDir = join(publicDir, name);
          if (existsSync(srcDir)) {
            copyDirSync(srcDir, join(outDir, name));
          }
        }

        // Copy all prod manifests
        const dir = 'prod';
        const dirPath = join(publicDir, 'manifests', dir);

        if (existsSync(dirPath)) {
          const destDir = join(outDir, 'manifests', dir);
          copyDirSync(dirPath, destDir);
        }
      }
    }
  };
}

export default defineConfig({
  root: './demo',
  plugins: [
    react({
      babel: {
        plugins: [
          // Add the React Compiler Babel plugin
          ['babel-plugin-react-compiler', { target: '19' }],
        ],
      },
    }),
    commonjs(),
    copySampleResourceFiles()
  ],
  // Handle .js files that contains JSX
  esbuild: {
    loader: 'jsx',
    include: /.*\.js$/,
    exclude: /node_modules/,
  },
  optimizeDeps: {
    esbuildOptions: {
      loader: { '.js': 'jsx' },
    },
  },
  // Resolve path aliases and Node.js polyfills
  resolve: {
    alias: {
      '@Components': resolve(__dirname, 'src/components'),
      '@TestData': resolve(__dirname, 'src/test_data'),
      '@Services': resolve(__dirname, 'src/services'),
      styles: resolve(__dirname, 'src/styles'),
      context: resolve(__dirname, 'src/context'),
      'path': 'path-browserify',
      'stream': 'stream-browserify',
      'buffer': 'buffer',
    }
  },
  // Environment variables
  define: {
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV || 'development'),
    __RAMP_V10__: true,
  },
  // CSS handling using the modern Dart Sass compiler API
  css: {
    preprocessorOptions: {
      scss: {
        api: 'modern-compiler',
      },
    },
  },
  // Dev server configuration
  server: {
    host: '0.0.0.0',
    port: 3003,
  },
  // Use public directory for static assets in development mode
  publicDir: isDev ? '../public' : false,
  // Build configuration for demo build
  build: {
    outDir: './dist',
    emptyOutDir: false,

  }
});
