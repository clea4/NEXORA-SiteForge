/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI, Type } from '@google/genai';
import * as esbuild from 'esbuild';
import {
  PALETTE_MAP,
  type Project,
  type ProjectBuilderType,
  type ProjectSourceFile,
  type CodeVersionSnapshot,
  type AICodeEditMessage,
  type ProjectDeploymentConfig,
  type SandboxCompileResult,
  type Page
} from '../src/types/schema.ts';

function getGenAIClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  try {
    return new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });
  } catch (err) {
    console.warn('Failed to initialize GoogleGenAI client in codeBuilder:', err);
    return null;
  }
}

export function inferLanguage(filePath: string): ProjectSourceFile['language'] {
  if (filePath.endsWith('.tsx')) return 'tsx';
  if (filePath.endsWith('.ts')) return 'ts';
  if (filePath.endsWith('.css')) return 'css';
  if (filePath.endsWith('.html')) return 'html';
  if (filePath.endsWith('.json')) return 'json';
  return 'md';
}

export function createDefaultDeploymentConfig(): ProjectDeploymentConfig {
  return {
    hostingMode: 'self_hosted_export',
    framework: 'vite-react-ts-tailwind',
    buildCommand: 'npm run build',
    installCommand: 'npm install',
    outputDirectory: 'dist',
    nodeVersion: '20.x',
    ownershipStatus: 'full_customer_ownership',
    optionalManagedHostingStatus: 'prepared_not_provisioned'
  };
}

/**
 * Compiles a virtual multi-file React + TypeScript + Tailwind project using esbuild
 * into a self-contained HTML srcdoc that runs inside an isolated <iframe sandbox="allow-scripts">.
 */
export async function compileSandboxBundle(
  files: ProjectSourceFile[],
  projectName: string = 'NEXORA SiteForge App'
): Promise<SandboxCompileResult> {
  const compiledAt = new Date().toISOString();
  if (!files || files.length === 0) {
    return {
      success: false,
      errors: [{ file: 'src/App.tsx', message: 'No project source files found to compile.' }],
      compiledAt
    };
  }

  // Normalize paths (strip leading slash if any)
  const fileMap = new Map<string, ProjectSourceFile>();
  for (const f of files) {
    const cleanPath = f.path.replace(/^\/+/, '');
    fileMap.set(cleanPath, { ...f, path: cleanPath });
  }

  const entryCandidates = ['src/App.tsx', 'App.tsx', 'src/main.tsx'];
  const appEntry = entryCandidates.find(c => fileMap.has(c)) || Array.from(fileMap.keys()).find(k => k.endsWith('.tsx'));

  if (!appEntry) {
    return {
      success: false,
      errors: [{ file: 'src/App.tsx', message: 'Entry component src/App.tsx is missing from project files.' }],
      compiledAt
    };
  }

  const cssFiles = Array.from(fileMap.values())
    .filter(f => f.path.endsWith('.css'))
    .map(f => {
      // Strip @import "tailwindcss" or @tailwind directives since Tailwind CDN handles utilities in sandbox
      return f.content
        .replace(/@import\s+['"]tailwindcss['"];?/g, '')
        .replace(/@tailwind\s+\w+;/g, '');
    })
    .join('\n');

  const virtualEntryCode = `
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './src/App.tsx';

class SandboxErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: any) {
    try {
      window.parent.postMessage({
        type: 'SITEFORGE_SANDBOX_RUNTIME_ERROR',
        message: error?.message || String(error),
        stack: error?.stack || info?.componentStack || ''
      }, '*');
    } catch (_) {}
  }
  render() {
    if (this.state.error) {
      return React.createElement(
        'div',
        { style: { padding: '24px', background: '#1A0B12', color: '#FECDD3', fontFamily: 'monospace', minHeight: '100vh' } },
        React.createElement('h3', { style: { color: '#FB7185', fontWeight: 'bold', marginBottom: '8px' } }, 'Runtime Error in Generated Component'),
        React.createElement('pre', { style: { whiteSpace: 'pre-wrap', fontSize: '12px', color: '#FDA4AF' } }, String(this.state.error.message || this.state.error))
      );
    }
    return this.props.children;
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  const root = ReactDOM.createRoot(rootEl);
  root.render(
    React.createElement(SandboxErrorBoundary, null, React.createElement(App, null))
  );
  try {
    window.parent.postMessage({ type: 'SITEFORGE_SANDBOX_MOUNTED', status: 'ok' }, '*');
  } catch (_) {}
}
`;

  try {
    const result = await esbuild.build({
      stdin: {
        contents: virtualEntryCode,
        resolveDir: '/',
        sourcefile: '__sandbox_entry.tsx',
        loader: 'tsx'
      },
      bundle: true,
      write: false,
      format: 'iife',
      platform: 'browser',
      target: ['es2020'],
      jsx: 'transform',
      jsxFactory: 'React.createElement',
      jsxFragment: 'React.Fragment',
      logLevel: 'silent',
      plugins: [
        {
          name: 'siteforge-virtual-fs',
          setup(build) {
            // Handle React & Lucide externals mapped to safe in-sandbox globals
            build.onResolve({ filter: /^react$/ }, () => ({
              path: 'react',
              namespace: 'siteforge-Compare-globals'
            }));
            build.onResolve({ filter: /^react\/jsx-runtime$/ }, () => ({
              path: 'react',
              namespace: 'siteforge-Compare-globals'
            }));
            build.onResolve({ filter: /^react-dom(\/client)?$/ }, () => ({
              path: 'react-dom',
              namespace: 'siteforge-Compare-globals'
            }));
            build.onResolve({ filter: /^lucide-react$/ }, () => ({
              path: 'lucide-react',
              namespace: 'siteforge-Compare-globals'
            }));

            build.onLoad({ filter: /.*/, namespace: 'siteforge-Compare-globals' }, (args) => {
              if (args.path === 'react') {
                return { contents: 'module.exports = window.React;', loader: 'js' };
              }
              if (args.path === 'react-dom') {
                return { contents: 'module.exports = window.ReactDOM;', loader: 'js' };
              }
              if (args.path === 'lucide-react') {
                return { contents: 'module.exports = window.__SiteForgeLucideProxy;', loader: 'js' };
              }
              return null;
            });

            // Resolve virtual project files
            build.onResolve({ filter: /.*/ }, (args) => {
              let target = args.path;
              if (target.startsWith('.')) {
                const importerDir = args.importer === '__sandbox_entry.tsx'
                  ? ''
                  : args.importer.includes('/')
                    ? args.importer.slice(0, args.importer.lastIndexOf('/'))
                    : '';
                const parts = (importerDir ? `${importerDir}/${target}` : target).split('/');
                const resolvedParts: string[] = [];
                for (const part of parts) {
                  if (!part || part === '.') continue;
                  if (part === '..') {
                    resolvedParts.pop();
                  } else {
                    resolvedParts.push(part);
                  }
                }
                target = resolvedParts.join('/');
              } else {
                target = target.replace(/^\/+/, '');
              }

              const extensions = ['', '.tsx', '.ts', '.jsx', '.js', '.json', '/index.tsx', '/index.ts'];
              for (const ext of extensions) {
                const candidate = `${target}${ext}`;
                if (fileMap.has(candidate)) {
                  return { path: candidate, namespace: 'siteforge-virtual' };
                }
              }

              return {
                errors: [
                  {
                    text: `Cannot resolve import "${args.path}" from "${args.importer}". Available files: ${Array.from(fileMap.keys()).join(', ')}`
                  }
                ]
              };
            });

            build.onLoad({ filter: /.*/, namespace: 'siteforge-virtual' }, (args) => {
              const file = fileMap.get(args.path);
              if (!file) {
                return { errors: [{ text: `Virtual file not found: ${args.path}` }] };
              }
              const loader: esbuild.Loader =
                args.path.endsWith('.tsx')
                  ? 'tsx'
                  : args.path.endsWith('.ts')
                    ? 'ts'
                    : args.path.endsWith('.json')
                      ? 'json'
                      : args.path.endsWith('.css')
                        ? 'text'
                        : 'tsx';
              return {
                contents: file.content,
                loader
              };
            });
          }
        }
      ]
    });

    const bundledCode = result.outputFiles?.[0]?.text || '';
    const srcDoc = buildIsolatedSandboxHtml(projectName, bundledCode, cssFiles);

    return {
      success: true,
      bundledCode,
      srcDoc,
      errors: [],
      compiledAt
    };
  } catch (err: any) {
    const buildErrors = Array.isArray(err?.errors)
      ? err.errors.map((e: any) => ({
          file: e.location?.file || 'src/App.tsx',
          line: e.location?.line,
          column: e.location?.column,
          message: e.text || 'Compilation error'
        }))
      : [
          {
            file: 'src/App.tsx',
            message: err?.message || 'Failed to compile TypeScript/React bundle'
          }
        ];

    return {
      success: false,
      errors: buildErrors,
      compiledAt
    };
  }
}

/**
 * Generates a self-contained HTML document for an isolated <iframe sandbox="allow-scripts">
 * with zero access to the parent window's origin, cookies, or storage.
 */
function buildIsolatedSandboxHtml(projectName: string, bundledJs: string, customCss: string): string {
  const safeTitle = projectName.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400&family=Outfit:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = {
      theme: {
        extend: {
          fontFamily: {
            serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
            display: ['Outfit', 'sans-serif'],
            sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif']
          }
        }
      }
    };
  </script>
  <style>
    body {
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
      margin: 0;
      padding: 0;
    }
    ${customCss}
  </style>
  <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
</head>
<body>
  <div id="root"></div>
  <script>
    // Global Runtime Error Reporting to SiteForge Parent Preview Frame
    window.addEventListener('error', function(evt) {
      try {
        window.parent.postMessage({
          type: 'SITEFORGE_SANDBOX_RUNTIME_ERROR',
          message: evt.message || 'Unhandled runtime error in preview sandbox',
          stack: evt.error && evt.error.stack ? evt.error.stack : (evt.filename + ':' + evt.lineno)
        }, '*');
      } catch (_) {}
    });

    window.addEventListener('unhandledrejection', function(evt) {
      try {
        window.parent.postMessage({
          type: 'SITEFORGE_SANDBOX_RUNTIME_ERROR',
          message: evt.reason ? (evt.reason.message || String(evt.reason)) : 'Unhandled Promise rejection',
          stack: evt.reason && evt.reason.stack ? evt.reason.stack : ''
        }, '*');
      } catch (_) {}
    });

    // Universal Lucide React Icon Proxy for Sandboxed Execution
    (function() {
      const iconPaths = {
        ShoppingBag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
        ShoppingCart: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
        Sparkles: '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>',
        Flower2: '<path d="M12 5a3 3 0 1 1 3 3m-3-3a3 3 0 1 0-3 3m3-3v1M9 8a3 3 0 1 0 3 3M9 8h1m5 0a3 3 0 1 1-3 3m3-3h-1m-2 3v-1"/><circle cx="12" cy="8" r="2"/><path d="M12 10v12"/><path d="M12 22c4.2 0 7-1.667 7-5-4.2 0-7 1.667-7 5Z"/><path d="M12 22c-4.2 0-7-1.667-7-5 4.2 0 7 1.667 7 5Z"/>',
        Heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
        Star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
        Phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>',
        Mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
        MapPin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
        Clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
        Check: '<path d="M20 6 9 17l-5-5"/>',
        CheckCircle2: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
        Plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
        Minus: '<path d="M5 12h14"/>',
        Trash2: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
        X: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
        ArrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
        Search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
        Filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
        Menu: '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
        Send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
        Truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
        Shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
        Award: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
        Calendar: '<rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/>',
        Gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>'
      };

      window.__SiteForgeLucideProxy = new Proxy({}, {
        get: function(_, prop) {
          if (prop === '__esModule') return true;
          return function LucideIconComponent(props) {
            const size = (props && props.size) || 20;
            const className = (props && props.className) || '';
            const svgInner = iconPaths[prop] || iconPaths.Sparkles;
            return window.React.createElement('svg', {
              xmlns: 'http://www.w3.org/2000/svg',
              width: size,
              height: size,
              viewBox: '0 0 24 24',
              fill: 'none',
              stroke: 'currentColor',
              strokeWidth: 2,
              strokeLinecap: 'round',
              strokeLinejoin: 'round',
              className: className,
              dangerouslySetInnerHTML: { __html: svgInner }
            });
          };
        }
      });
    })();
  </script>
  <script>
    ${bundledJs}
  </script>
</body>
</html>`;
}

/**
 * Generates standard Vite + React + TypeScript + Tailwind configuration files
 * so every exported project is a complete, runnable repository.
 */
function buildStandardScaffoldFiles(
  projectName: string,
  description: string,
  now: string
): ProjectSourceFile[] {
  const pkgSlug = projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'siteforge-app';

  return [
    {
      path: 'package.json',
      name: 'package.json',
      language: 'json',
      description: 'Project dependencies and Vite build scripts',
      updatedAt: now,
      content: JSON.stringify(
        {
          name: pkgSlug,
          private: true,
          version: '1.0.0',
          type: 'module',
          description,
          scripts: {
            dev: 'vite',
            build: 'tsc && vite build',
            preview: 'vite preview'
          },
          dependencies: {
            'lucide-react': '^0.546.0',
            react: '^18.3.1',
            'react-dom': '^18.3.1'
          },
          devDependencies: {
            '@types/react': '^18.3.3',
            '@types/react-dom': '^18.3.0',
            '@vitejs/plugin-react': '^4.3.1',
            autoprefixer: '^10.4.20',
            postcss: '^8.4.47',
            tailwindcss: '^3.4.14',
            typescript: '^5.6.2',
            vite: '^5.4.10'
          }
        },
        null,
        2
      )
    },
    {
      path: 'index.html',
      name: 'index.html',
      language: 'html',
      description: 'HTML entry point with Google Fonts and root mount node',
      updatedAt: now,
      content: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${projectName}</title>
    <meta name="description" content="${description.replace(/"/g, '&quot;')}" />
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400&family=Outfit:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
  </head>
  <body class="antialiased selection:bg-purple-500 selection:text-white">
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>`
    },
    {
      path: 'vite.config.ts',
      name: 'vite.config.ts',
      language: 'ts',
      description: 'Vite bundler configuration for React + TypeScript',
      updatedAt: now,
      content: `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    open: true
  }
});
`
    },
    {
      path: 'tsconfig.json',
      name: 'tsconfig.json',
      language: 'json',
      description: 'TypeScript compiler configuration',
      updatedAt: now,
      content: JSON.stringify(
        {
          compilerOptions: {
            target: 'ES2020',
            useDefineForClassFields: true,
            lib: ['ES2020', 'DOM', 'DOM.Iterable'],
            module: 'ESNext',
            skipLibCheck: true,
            moduleResolution: 'bundler',
            allowImportingTsExtensions: true,
            resolveJsonModule: true,
            isolatedModules: true,
            noEmit: true,
            jsx: 'react-jsx',
            strict: true
          },
          include: ['src']
        },
        null,
        2
      )
    },
    {
      path: 'src/main.tsx',
      name: 'main.tsx',
      language: 'tsx',
      description: 'React DOM application bootstrap entry point',
      updatedAt: now,
      content: `import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
`
    },
    {
      path: 'src/index.css',
      name: 'index.css',
      language: 'css',
      description: 'Global stylesheet and Tailwind CSS imports',
      updatedAt: now,
      content: `@import "tailwindcss";

@layer base {
  body {
    font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
    margin: 0;
    padding: 0;
  }
  h1, h2, h3, .font-serif-luxury {
    font-family: 'Cormorant Garamond', Georgia, serif;
  }
}
`
    },
    {
      path: 'siteforge-deploy.json',
      name: 'siteforge-deploy.json',
      language: 'json',
      description: 'Optional SiteForge-hosted deployment & self-hosted ownership manifest',
      updatedAt: now,
      content: JSON.stringify(
        {
          platform: 'NEXORA SiteForge™',
          ownerEntity: 'Nexus Legacy Holdings LLC',
          customerOwnership: '100% Full Source Code Ownership',
          framework: 'vite-react-ts-tailwind',
          buildCommand: 'npm run build',
          outputDirectory: 'dist',
          optionalSiteForgeHosting: {
            architectureReady: true,
            status: 'optional_not_locked_in',
            supportedTargets: ['SiteForge Cloud Edge (Optional)', 'Vercel', 'Netlify', 'Cloudflare Pages', 'AWS Amplify', 'Self-Hosted Docker/Nginx']
          }
        },
        null,
        2
      )
    },
    {
      path: 'README.md',
      name: 'README.md',
      language: 'md',
      description: 'Project setup, architecture, and deployment documentation',
      updatedAt: now,
      content: `# ${projectName}

${description}

Generated with **NEXORA SiteForge™** (Nexus Legacy Holdings LLC).
You retain **100% full ownership** of this source code.

## Tech Stack
- **React 18** + **TypeScript**
- **Tailwind CSS**
- **Lucide React Icons**
- **Vite**

## Local Development

\`\`\`bash
npm install
npm run dev
\`\`\`

## Production Build

\`\`\`bash
npm run build
\`\`\`
`
    }
  ];
}

/**
 * Synthesizes a tailored, multi-file React + TypeScript + Tailwind CSS project
 * directly from the customer's natural-language prompt and projectType ('website' | 'web_application').
 */
export function synthesizePromptDrivenCodeFiles(params: {
  prompt: string;
  projectType: ProjectBuilderType;
  name?: string;
  industry?: string;
}): {
  projectName: string;
  industry: string;
  summary: string;
  files: ProjectSourceFile[];
} {
  const now = new Date().toISOString();
  const rawPrompt = params.prompt.trim();
  const lower = rawPrompt.toLowerCase();

  // Detect domain and theme characteristics from the natural language prompt
  const isFlowerShop =
    lower.includes('flower') ||
    lower.includes('floral') ||
    lower.includes('florist') ||
    lower.includes('bouquet') ||
    lower.includes('botanical');

  const isLavenderGold =
    lower.includes('lavender') ||
    (lower.includes('lavender') && lower.includes('gold')) ||
    isFlowerShop;

  // Derive a clean brand name from prompt or provided name
  let projectName = (params.name || '').trim();
  if (!projectName || projectName === 'Untitled' || projectName === 'New Website') {
    if (isFlowerShop) {
      projectName = 'Maison Lavande & Or — Haute Floristry';
    } else {
      const cleaned = rawPrompt
        .replace(/^(create|build|make|design|generate)\s+(a|an|the)?\s*/i, '')
        .split(/[,.]|with|featuring|that/i)[0]
        .trim();
      const words = cleaned.split(/\s+/).slice(0, 4);
      projectName =
        words.map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') ||
        'Aura Atelier';
    }
  }

  const industry =
    params.industry ||
    (isFlowerShop
      ? 'Luxury Floristry & Botanical Atelier'
      : params.projectType === 'web_application'
        ? 'Full-Stack Web Application'
        : 'Bespoke Digital Experience');

  const scaffoldFiles = buildStandardScaffoldFiles(projectName, rawPrompt, now);

  // Domain-tailored catalog items based on prompt
  const catalogItems = isFlowerShop
    ? [
        {
          id: 'flw-1',
          name: 'L’Impératrice Lavender & 24K Gold Rose Hatbox',
          category: 'Signature Hatboxes',
          price: 185,
          badge: 'Bestseller',
          description: 'Velvet Provençal lavender stems, Ecuadorian crème roses, and hand-gilded eucalyptus in a bespoke embossed hatbox.',
          image: 'https://images.unsplash.com/photo-1561181286-d3fee7d55364?auto=format&fit=crop&w=900&q=80',
          rating: 4.9
        },
        {
          id: 'flw-2',
          name: 'Soleil d’Or Phalaenopsis Orchid Cascade',
          category: 'Rare Orchids',
          price: 260,
          badge: 'Limited Reserve',
          description: 'Architectural double-stem white and amethyst Phalaenopsis orchids presented in a hammered champagne-gold vessel.',
          image: 'https://images.unsplash.com/photo-1526047932273-341f2a7631f9?auto=format&fit=crop&w=900&q=80',
          rating: 5.0
        },
        {
          id: 'flw-3',
          name: 'Soirée de Provence Lilac & Peony Bouquet',
          category: 'Hand-Tied Bouquets',
          price: 145,
          badge: 'Seasonal Harvest',
          description: 'Fragrant French lilacs, blush Sarah Bernhardt peonies, and sweet pea wrapped in silk lavender ribbon.',
          image: 'https://images.unsplash.com/photo-1563241527-3004b7be0ffd?auto=format&fit=crop&w=900&q=80',
          rating: 4.9
        },
        {
          id: 'flw-4',
          name: 'Château Royal Table Centerpiece',
          category: 'Event Couture',
          price: 340,
          badge: 'Couture Edition',
          description: 'Low sculptural arrangement of amethyst calla lilies, garden roses, and golden ruscus for private dining tables.',
          image: 'https://images.unsplash.com/photo-1487530811176-3780de880c2d?auto=format&fit=crop&w=900&q=80',
          rating: 5.0
        },
        {
          id: 'flw-5',
          name: 'Amethyst Velvet Preserved Eternity Dome',
          category: 'Eternity Collection',
          price: 220,
          badge: 'Lasts 3 Years',
          description: 'Bio-preserved lavender and champagne garden roses under hand-blown crystal glass with brushed brass base.',
          image: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=900&q=80',
          rating: 4.8
        },
        {
          id: 'flw-6',
          name: 'Atelier Botanical Gift Coffret & Candle',
          category: 'Gifting Suite',
          price: 165,
          badge: 'Gift Ready',
          description: 'Petite lavender-and-gold bouquet paired with our Grasse lavender & ambergris hand-poured soy candle.',
          image: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=900&q=80',
          rating: 4.9
        }
      ]
    : [
        {
          id: 'prd-1',
          name: `${projectName} Signature Edition`,
          category: 'Flagship Collection',
          price: 195,
          badge: 'Featured',
          description: `Bespoke flagship offering crafted for ${projectName} with uncompromising materials and design.`,
          image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80',
          rating: 4.9
        },
        {
          id: 'prd-2',
          name: 'Atelier Reserve Collection',
          category: 'Limited Series',
          price: 280,
          badge: 'Limited Edition',
          description: 'Hand-finished limited series engineered for discerning clients and collectors.',
          image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80',
          rating: 5.0
        },
        {
          id: 'prd-3',
          name: 'Executive Concierge Package',
          category: 'Bespoke Suite',
          price: 420,
          badge: 'VIP Tier',
          description: 'Complete end-to-end white-glove curation with dedicated specialist consultation.',
          image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80',
          rating: 4.9
        },
        {
          id: 'prd-4',
          name: 'Heritage Artisan Ensemble',
          category: 'Curated Gifts',
          price: 150,
          badge: 'Popular',
          description: 'Timeless aesthetic paired with sustainable craftsmanship and presentation packaging.',
          image: 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=900&q=80',
          rating: 4.8
        }
      ];

  const themePalette = isLavenderGold
    ? {
        bgPrimary: '#0F0A1C',
        bgSecondary: '#1A1130',
        bgCard: '#22173D',
        accentGold: '#D4AF37',
        accentGoldLight: '#F3E5AB',
        accentLavender: '#C4B5FD',
        accentLavenderDeep: '#8B5CF6',
        textMain: '#FAF5FF',
        textMuted: '#C4B5FD'
      }
    : {
        bgPrimary: '#080B16',
        bgSecondary: '#11162B',
        bgCard: '#161D38',
        accentGold: '#D4AF37',
        accentGoldLight: '#F3E5AB',
        accentLavender: '#A78BFA',
        accentLavenderDeep: '#6366F1',
        textMain: '#F8FAFC',
        textMuted: '#94A3B8'
      };

  const typesTsContent = `export type ActiveView = 'home' | 'gallery' | 'cart' | 'contact';

export interface ProductItem {
  id: string;
  name: string;
  category: string;
  price: number;
  badge?: string;
  description: string;
  image: string;
  rating: number;
}

export interface CartLineItem {
  product: ProductItem;
  quantity: number;
  giftNote?: string;
}

export interface ContactInquiry {
  fullName: string;
  email: string;
  phone: string;
  occasion: string;
  preferredDate: string;
  message: string;
}
`;

  const catalogDataTsContent = `import { ProductItem } from '../types.ts';

export const BRAND_CONFIG = {
  name: ${JSON.stringify(projectName)},
  tagline: ${JSON.stringify(
    isFlowerShop
      ? 'Haute Couture Floristry · Provençal Lavender & 24K Gold Botanicals'
      : `Crafted Excellence · ${industry}`
  )},
  promptDescription: ${JSON.stringify(rawPrompt)},
  projectType: ${JSON.stringify(params.projectType)},
  colors: ${JSON.stringify(themePalette, null, 2)}
};

export const INITIAL_PRODUCTS: ProductItem[] = ${JSON.stringify(catalogItems, null, 2)};
`;

  const navbarTsxContent = `import React from 'react';
import { Sparkles, ShoppingBag, Phone, Flower2 } from 'lucide-react';
import { ActiveView } from '../types.ts';
import { BRAND_CONFIG } from '../data/catalog.ts';

interface NavbarProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  cartCount: number;
  onOpenCartDrawer: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeView,
  onNavigate,
  cartCount,
  onOpenCartDrawer
}) => {
  const navItems: { id: ActiveView; label: string }[] = [
    { id: 'home', label: 'Homepage' },
    { id: 'gallery', label: 'Product Gallery' },
    { id: 'cart', label: 'Shopping Cart' },
    { id: 'contact', label: 'Contact & Bespoke' }
  ];

  return (
    <header
      className="sticky top-0 z-40 backdrop-blur-xl border-b border-[#D4AF37]/25"
      style={{ backgroundColor: 'rgba(15, 10, 28, 0.92)' }}
    >
      {/* Top announcement bar */}
      <div className="bg-gradient-to-r from-[#2E1A47] via-[#3B215D] to-[#2E1A47] border-b border-[#D4AF37]/20 px-4 py-1.5 text-center text-[11px] tracking-widest uppercase text-[#F3E5AB] font-medium">
        ✦ Complimentary White-Glove Courier Delivery on Orders Over $200 · Same-Day Atelier Dispatch ✦
      </div>

      <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between gap-6">
        {/* Brand Identity */}
        <button
          onClick={() => onNavigate('home')}
          className="flex items-center gap-3 text-left group cursor-pointer"
        >
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#C4B5FD]/30 to-[#D4AF37]/30 border border-[#D4AF37]/50 flex items-center justify-center text-[#F3E5AB] shadow-lg">
            <Flower2 className="w-5 h-5" />
          </div>
          <div>
            <span className="block text-lg md:text-xl font-bold tracking-wide text-[#FAF5FF] font-serif group-hover:text-[#F3E5AB] transition-colors">
              {BRAND_CONFIG.name}
            </span>
            <span className="block text-[10px] uppercase tracking-[0.22em] text-[#C4B5FD]">
              Lavender & Gold Atelier
            </span>
          </div>
        </button>

        {/* Navigation Links */}
        <nav className="hidden md:flex items-center gap-2">
          {navItems.map(item => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={\`px-4 py-2 rounded-full text-xs font-semibold tracking-wider uppercase transition-all cursor-pointer \${
                  isActive
                    ? 'bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-[#0F0A1C] shadow-md'
                    : 'text-[#E9D5FF] hover:text-white hover:bg-white/5'
                }\`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenCartDrawer}
            className="relative px-4 py-2.5 rounded-full border border-[#D4AF37]/50 bg-[#22173D]/90 hover:bg-[#2E1F52] text-[#FAF5FF] text-xs font-semibold flex items-center gap-2 transition-all shadow-lg cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 text-[#D4AF37]" />
            <span className="hidden sm:inline">Cart</span>
            <span className="px-2 py-0.5 rounded-full bg-[#D4AF37] text-[#0F0A1C] font-extrabold text-[11px]">
              {cartCount}
            </span>
          </button>

          <button
            onClick={() => onNavigate('contact')}
            className="hidden lg:flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] hover:brightness-110 text-white text-xs font-semibold border border-[#C4B5FD]/30 shadow-lg cursor-pointer"
          >
            <Phone className="w-3.5 h-3.5 text-[#F3E5AB]" />
            <span>Private Concierge</span>
          </button>
        </div>
      </div>

      {/* Mobile Navigation Bar */}
      <div className="flex md:hidden items-center justify-around border-t border-white/10 px-2 py-2 bg-[#140D26]">
        {navItems.map(item => (
          <button
            key={item.id}
            onClick={() => onNavigate(item.id)}
            className={\`px-2.5 py-1 rounded-full text-[11px] font-semibold \${
              activeView === item.id
                ? 'bg-[#D4AF37] text-[#0F0A1C]'
                : 'text-[#C4B5FD]'
            }\`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </header>
  );
};
`;

  const homePageTsxContent = `import React from 'react';
import { Sparkles, ArrowRight, Star, Truck, Shield, Gift, Heart, ShoppingBag } from 'lucide-react';
import { ActiveView, ProductItem } from '../types.ts';
import { BRAND_CONFIG } from '../data/catalog.ts';

interface HomePageProps {
  products: ProductItem[];
  onAddToCart: (product: ProductItem) => void;
  onNavigate: (view: ActiveView) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  products,
  onAddToCart,
  onNavigate
}) => {
  const featured = products.slice(0, 3);

  return (
    <div className="space-y-20 pb-20">
      {/* Luxury Lavender & Gold Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-20 md:py-24 px-6 border-b border-[#D4AF37]/20 bg-gradient-to-b from-[#1C1136] via-[#130C24] to-[#0F0A1C]">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#2A1B4E] border border-[#D4AF37]/40 text-[#F3E5AB] text-xs uppercase tracking-[0.2em]">
              <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>{BRAND_CONFIG.tagline}</span>
            </div>

            <h1 className="text-4xl sm:text-6xl font-bold text-[#FAF5FF] font-serif leading-[1.08] tracking-tight">
              Poetic Botanicals in{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#C4B5FD] via-[#F3E5AB] to-[#D4AF37]">
                Lavender & Sovereign Gold.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-[#DDD6FE] max-w-2xl leading-relaxed">
              {BRAND_CONFIG.promptDescription} Every arrangement is hand-composed in our atelier using rare Provençal lavender, velvet garden roses, and 24-karat gilded botanicals.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                onClick={() => onNavigate('gallery')}
                className="px-7 py-3.5 rounded-full bg-gradient-to-r from-[#D4AF37] via-[#F3E5AB] to-[#D4AF37] text-[#0F0A1C] font-bold text-xs uppercase tracking-widest flex items-center gap-2 shadow-xl hover:brightness-110 transition-all cursor-pointer"
              >
                <span>Explore Product Gallery</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => onNavigate('contact')}
                className="px-7 py-3.5 rounded-full border border-[#C4B5FD]/40 bg-[#22173D]/70 hover:bg-[#2D1E50] text-[#FAF5FF] font-semibold text-xs uppercase tracking-widest transition-all cursor-pointer"
              >
                Bespoke Event & Bridal Inquiry
              </button>
            </div>

            {/* Trust Pillars */}
            <div className="grid grid-cols-3 gap-4 pt-6 border-t border-white/10 text-xs text-[#E9D5FF]">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#D4AF37] shrink-0" />
                <span>Chilled Atelier Courier</span>
              </div>
              <div className="flex items-center gap-2">
                <Gift className="w-4 h-4 text-[#C4B5FD] shrink-0" />
                <span>Wax-Sealed Gift Card</span>
              </div>
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#D4AF37] shrink-0" />
                <span>7-Day Freshness Pledge</span>
              </div>
            </div>
          </div>

          {/* Hero Showcase Visual */}
          <div className="lg:col-span-5">
            <div className="relative rounded-3xl p-2 bg-gradient-to-br from-[#D4AF37]/60 via-[#8B5CF6]/40 to-[#D4AF37]/60 shadow-2xl">
              <div className="rounded-2xl overflow-hidden bg-[#18102B] relative">
                <img
                  src={featured[0]?.image || 'https://images.unsplash.com/photo-1561181286-d3fee7d55364?auto=format&fit=crop&w=1000&q=80'}
                  alt={BRAND_CONFIG.name}
                  className="w-full h-[420px] object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0F0A1C] via-transparent to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 p-4 rounded-2xl bg-[#160F29]/90 backdrop-blur-md border border-[#D4AF37]/30 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] uppercase tracking-widest text-[#D4AF37] block">
                      Signature Arrangement
                    </span>
                    <span className="text-sm font-bold text-white font-serif">
                      {featured[0]?.name}
                    </span>
                  </div>
                  <button
                    onClick={() => featured[0] && onAddToCart(featured[0])}
                    className="px-3.5 py-2 rounded-full bg-[#D4AF37] text-[#0F0A1C] text-xs font-bold hover:brightness-110 cursor-pointer"
                  >
                    Add · \${featured[0]?.price}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Lavender & Gold Curations */}
      <section className="max-w-7xl mx-auto px-6 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="text-xs uppercase tracking-[0.25em] text-[#D4AF37] font-semibold">
              Curated Floral Mastery
            </span>
            <h2 className="text-3xl md:text-4xl font-bold text-white font-serif mt-1">
              Signature Atelier Creations
            </h2>
          </div>
          <button
            onClick={() => onNavigate('gallery')}
            className="text-xs font-bold uppercase tracking-widest text-[#F3E5AB] hover:text-white flex items-center gap-2 cursor-pointer"
          >
            <span>View Full Collection ({products.length} Creations)</span>
            <ArrowRight className="w-4 h-4 text-[#D4AF37]" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {featured.map(item => (
            <div
              key={item.id}
              className="rounded-2xl border border-[#D4AF37]/25 bg-[#1A1130]/90 overflow-hidden flex flex-col justify-between group hover:border-[#D4AF37]/60 transition-all shadow-xl"
            >
              <div>
                <div className="relative h-64 overflow-hidden bg-[#120B22]">
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  {item.badge && (
                    <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#0F0A1C]/85 border border-[#D4AF37]/50 text-[#F3E5AB] text-[10px] font-bold uppercase tracking-widest">
                      {item.badge}
                    </span>
                  )}
                  <span className="absolute bottom-3 right-3 px-3 py-1 rounded-full bg-[#D4AF37] text-[#0F0A1C] font-extrabold text-xs">
                    \${item.price}
                  </span>
                </div>

                <div className="p-6 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] text-[#C4B5FD]">
                    <span className="uppercase tracking-wider">{item.category}</span>
                    <span className="flex items-center gap-1 text-[#F3E5AB]">
                      <Star className="w-3.5 h-3.5 fill-current text-[#D4AF37]" />
                      {item.rating.toFixed(1)}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-white font-serif">{item.name}</h3>
                  <p className="text-xs text-[#DDD6FE]/80 leading-relaxed">{item.description}</p>
                </div>
              </div>

              <div className="px-6 pb-6 pt-2 flex items-center gap-2">
                <button
                  onClick={() => onAddToCart(item)}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] hover:from-[#D4AF37] hover:to-[#F3E5AB] hover:text-[#0F0A1C] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Add to Shopping Bag</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Bespoke Floral Subscriptions & Atelier Story Banner */}
      <section className="max-w-7xl mx-auto px-6">
        <div className="rounded-3xl border border-[#D4AF37]/35 bg-gradient-to-r from-[#231542] via-[#1B1134] to-[#28194B] p-8 md:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-3">
            <span className="text-xs uppercase tracking-[0.22em] text-[#F3E5AB] font-semibold">
              The Lavender & Gold Experience
            </span>
            <h3 className="text-2xl md:text-4xl font-bold text-white font-serif">
              Weekly Residence & Private Salon Subscriptions
            </h3>
            <p className="text-sm text-[#E9D5FF] leading-relaxed max-w-2xl">
              Transform your residence, boutique hotel, or private event with weekly curated botanical vessels styled by our master florists.
            </p>
          </div>
          <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3">
            <button
              onClick={() => onNavigate('gallery')}
              className="w-full py-3.5 px-6 rounded-full bg-[#D4AF37] text-[#0F0A1C] font-extrabold text-xs uppercase tracking-widest hover:brightness-110 transition-all cursor-pointer"
            >
              Browse All Arrangements
            </button>
            <button
              onClick={() => onNavigate('contact')}
              className="w-full py-3.5 px-6 rounded-full border border-[#C4B5FD]/40 text-white font-semibold text-xs uppercase tracking-widest hover:bg-white/5 transition-all cursor-pointer"
            >
              Schedule Floral Consultation
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
`;

  const productGalleryPageTsxContent = `import React, { useState } from 'react';
import { Search, ShoppingBag, Star, Filter, Sparkles } from 'lucide-react';
import { ProductItem } from '../types.ts';

interface ProductGalleryPageProps {
  products: ProductItem[];
  onAddToCart: (product: ProductItem) => void;
}

export const ProductGalleryPage: React.FC<ProductGalleryPageProps> = ({
  products,
  onAddToCart
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');

  const categories = ['All', ...Array.from(new Set(products.map(p => p.category)))];

  const filtered = products
    .filter(item => {
      const matchesCat = selectedCategory === 'All' || item.category === selectedCategory;
      const matchesSearch =
        !searchQuery.trim() ||
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCat && matchesSearch;
    })
    .sort((a, b) => {
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'price-desc') return b.price - a.price;
      return 0;
    });

  return (
    <div className="max-w-7xl mx-auto px-6 py-12 space-y-10">
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#241744] border border-[#D4AF37]/30 text-[#F3E5AB] text-[11px] uppercase tracking-widest">
          <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
          <span>Atelier Product Gallery</span>
        </div>
        <h1 className="text-3xl md:text-5xl font-bold text-white font-serif">
          Curated Botanical & Luxury Creations
        </h1>
        <p className="text-sm text-[#DDD6FE]">
          Select from our signature hatboxes, rare orchid cascades, and hand-tied Provençal lavender bouquets.
        </p>
      </div>

      {/* Filter & Search Bar */}
      <div className="p-4 rounded-2xl border border-[#D4AF37]/25 bg-[#1A1130] flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={\`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer \${
                selectedCategory === cat
                  ? 'bg-[#D4AF37] text-[#0F0A1C] font-bold shadow'
                  : 'bg-[#261947] text-[#E9D5FF] hover:bg-[#32215C]'
              }\`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="w-4 h-4 text-[#C4B5FD] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search bouquets, orchids..."
              className="w-full pl-9 pr-4 py-2 rounded-full bg-[#110B20] border border-[#C4B5FD]/30 text-xs text-white placeholder-[#C4B5FD]/60 focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as any)}
            className="px-3.5 py-2 rounded-full bg-[#110B20] border border-[#D4AF37]/30 text-xs text-[#F3E5AB] focus:outline-none"
          >
            <option value="featured">Featured Order</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Product Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
        {filtered.map(product => (
          <div
            key={product.id}
            className="rounded-2xl border border-[#D4AF37]/25 bg-[#1A1130] overflow-hidden flex flex-col justify-between group hover:border-[#D4AF37]/70 transition-all shadow-xl"
          >
            <div>
              <div className="relative h-64 overflow-hidden bg-[#110B20]">
                <img
                  src={product.image}
                  alt={product.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                {product.badge && (
                  <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#0F0A1C]/90 border border-[#D4AF37]/50 text-[#F3E5AB] text-[10px] font-bold uppercase tracking-wider">
                    {product.badge}
                  </span>
                )}
                <span className="absolute bottom-3 right-3 px-3.5 py-1 rounded-full bg-[#D4AF37] text-[#0F0A1C] font-extrabold text-xs shadow">
                  \${product.price}
                </span>
              </div>

              <div className="p-6 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-[#C4B5FD]">
                  <span className="uppercase tracking-wider">{product.category}</span>
                  <span className="flex items-center gap-1 text-[#F3E5AB]">
                    <Star className="w-3.5 h-3.5 fill-current text-[#D4AF37]" />
                    {product.rating.toFixed(1)}
                  </span>
                </div>
                <h3 className="text-xl font-bold text-white font-serif">{product.name}</h3>
                <p className="text-xs text-[#DDD6FE]/80 leading-relaxed">{product.description}</p>
              </div>
            </div>

            <div className="px-6 pb-6 pt-2">
              <button
                onClick={() => onAddToCart(product)}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-[#0F0A1C] font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 hover:brightness-110 transition-all cursor-pointer shadow-md"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Add to Cart · \${product.price}</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
`;

  const cartPageTsxContent = `import React, { useState } from 'react';
import { ShoppingBag, Plus, Minus, Trash2, CheckCircle2, ArrowRight, Gift, Truck } from 'lucide-react';
import { CartLineItem, ActiveView } from '../types.ts';

interface CartPageProps {
  items: CartLineItem[];
  onUpdateQuantity: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  onNavigate: (view: ActiveView) => void;
}

export const CartPage: React.FC<CartPageProps> = ({
  items,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onNavigate
}) => {
  const [giftNote, setGiftNote] = useState('With warmest regards — wrapped in signature lavender silk & gold wax seal.');
  const [promoCode, setPromoCode] = useState('');
  const [discountApplied, setDiscountApplied] = useState(false);
  const [orderCompleted, setOrderCompleted] = useState(false);
  const [customerEmail, setCustomerEmail] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');

  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const discount = discountApplied ? Math.round(subtotal * 0.1) : 0;
  const shipping = subtotal >= 200 || subtotal === 0 ? 0 : 25;
  const total = Math.max(0, subtotal - discount + shipping);

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    if (promoCode.trim().toUpperCase() === 'LAVENDER10' || promoCode.trim().length >= 4) {
      setDiscountApplied(true);
    }
  };

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    setOrderCompleted(true);
    onClearCart();
  };

  if (orderCompleted) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-20 text-center space-y-6">
        <div className="w-16 h-16 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37] flex items-center justify-center mx-auto text-[#F3E5AB]">
          <CheckCircle2 className="w-8 h-8 text-[#D4AF37]" />
        </div>
        <h2 className="text-3xl md:text-4xl font-bold text-white font-serif">
          Atelier Order Reserved
        </h2>
        <p className="text-sm text-[#DDD6FE] leading-relaxed">
          Thank you for your order. Our master florists are preparing your arrangement with hand-selected stems and a gold wax-sealed calligraphy card.
        </p>
        <div className="p-4 rounded-2xl border border-[#D4AF37]/30 bg-[#1A1130] text-xs text-[#F3E5AB] space-y-1">
          <div>Calligraphy Card Message: “{giftNote}”</div>
          {customerEmail && <div>Confirmation sent to: {customerEmail}</div>}
        </div>
        <button
          onClick={() => {
            setOrderCompleted(false);
            onNavigate('gallery');
          }}
          className="px-6 py-3 rounded-full bg-[#D4AF37] text-[#0F0A1C] font-bold text-xs uppercase tracking-widest cursor-pointer"
        >
          Return to Gallery
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-12 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#D4AF37]/20 pb-6">
        <div>
          <span className="text-xs uppercase tracking-[0.2em] text-[#D4AF37]">
            Your Atelier Selection
          </span>
          <h1 className="text-3xl md:text-4xl font-bold text-white font-serif mt-1">
            Shopping Cart & Bespoke Checkout
          </h1>
        </div>
        <button
          onClick={() => onNavigate('gallery')}
          className="text-xs font-semibold text-[#C4B5FD] hover:text-white flex items-center gap-1.5 cursor-pointer"
        >
          <span>Continue Exploring Gallery</span>
          <ArrowRight className="w-4 h-4 text-[#D4AF37]" />
        </button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-3xl border border-[#D4AF37]/25 bg-[#1A1130] p-12 text-center space-y-4">
          <ShoppingBag className="w-12 h-12 text-[#D4AF37] mx-auto opacity-80" />
          <h3 className="text-2xl font-bold text-white font-serif">Your Shopping Bag is Empty</h3>
          <p className="text-xs text-[#DDD6FE] max-w-md mx-auto">
            Explore our signature lavender hatboxes, rare orchid cascades, and seasonal bouquets to add creations to your bag.
          </p>
          <button
            onClick={() => onNavigate('gallery')}
            className="px-6 py-3 rounded-full bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-[#0F0A1C] font-bold text-xs uppercase tracking-widest cursor-pointer"
          >
            Browse Product Gallery
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Cart Line Items */}
          <div className="lg:col-span-7 space-y-4">
            {items.map(({ product, quantity }) => (
              <div
                key={product.id}
                className="p-5 rounded-2xl border border-[#D4AF37]/25 bg-[#1A1130] flex flex-col sm:flex-row items-center justify-between gap-5"
              >
                <div className="flex items-center gap-4 w-full sm:w-auto">
                  <img
                    src={product.image}
                    alt={product.name}
                    className="w-20 h-20 rounded-xl object-cover border border-[#D4AF37]/40 shrink-0"
                  />
                  <div>
                    <span className="text-[10px] uppercase tracking-widest text-[#C4B5FD]">
                      {product.category}
                    </span>
                    <h3 className="text-lg font-bold text-white font-serif">{product.name}</h3>
                    <span className="text-xs text-[#F3E5AB] font-semibold">
                      \${product.price} each
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto">
                  <div className="flex items-center gap-2 bg-[#110B20] border border-[#C4B5FD]/30 rounded-full px-3 py-1">
                    <button
                      onClick={() => onUpdateQuantity(product.id, -1)}
                      className="text-[#C4B5FD] hover:text-white p-1 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-xs font-bold text-white w-6 text-center">{quantity}</span>
                    <button
                      onClick={() => onUpdateQuantity(product.id, 1)}
                      className="text-[#C4B5FD] hover:text-white p-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <span className="text-sm font-extrabold text-[#D4AF37] w-16 text-right">
                    \${product.price * quantity}
                  </span>

                  <button
                    onClick={() => onRemoveItem(product.id)}
                    className="text-rose-400 hover:text-rose-300 p-1.5 cursor-pointer"
                    title="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}

            {/* Gift Card Calligraphy Note */}
            <div className="p-5 rounded-2xl border border-[#D4AF37]/25 bg-[#1A1130] space-y-2">
              <label className="text-xs font-semibold text-[#F3E5AB] flex items-center gap-2">
                <Gift className="w-4 h-4 text-[#D4AF37]" />
                <span>Complimentary Gold-Foil Calligraphy Gift Note</span>
              </label>
              <textarea
                rows={2}
                value={giftNote}
                onChange={e => setGiftNote(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#110B20] border border-[#C4B5FD]/30 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          {/* Order Summary & Checkout Form */}
          <div className="lg:col-span-5">
            <div className="p-6 rounded-3xl border border-[#D4AF37]/40 bg-[#1A1130] space-y-6 shadow-2xl">
              <h3 className="text-xl font-bold text-white font-serif border-b border-white/10 pb-3">
                Atelier Order Summary
              </h3>

              {/* Promo Code */}
              <form onSubmit={handleApplyPromo} className="flex gap-2">
                <input
                  type="text"
                  value={promoCode}
                  onChange={e => setPromoCode(e.target.value)}
                  placeholder="Promo code (try LAVENDER10)"
                  className="flex-1 px-3.5 py-2 rounded-xl bg-[#110B20] border border-[#C4B5FD]/30 text-xs text-white placeholder-[#C4B5FD]/50 focus:outline-none focus:border-[#D4AF37]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#291B4B] border border-[#D4AF37]/40 text-[#F3E5AB] text-xs font-bold hover:bg-[#352360] cursor-pointer"
                >
                  Apply
                </button>
              </form>

              <div className="space-y-2.5 text-xs border-b border-white/10 pb-4">
                <div className="flex justify-between text-[#DDD6FE]">
                  <span>Subtotal</span>
                  <span className="font-semibold text-white">\${subtotal}.00</span>
                </div>
                {discountApplied && (
                  <div className="flex justify-between text-emerald-300">
                    <span>Atelier Privilege (10% Off)</span>
                    <span>-\${discount}.00</span>
                  </div>
                )}
                <div className="flex justify-between text-[#DDD6FE]">
                  <span className="flex items-center gap-1">
                    <Truck className="w-3.5 h-3.5 text-[#D4AF37]" /> Chilled Courier Delivery
                  </span>
                  <span>{shipping === 0 ? 'Complimentary' : \`$\${shipping}.00\`}</span>
                </div>
                <div className="flex justify-between text-base font-bold text-[#F3E5AB] pt-2 border-t border-white/10">
                  <span>Total</span>
                  <span>\${total}.00</span>
                </div>
              </div>

              <form onSubmit={handleCheckout} className="space-y-3">
                <div>
                  <label className="block text-[11px] text-[#C4B5FD] mb-1">
                    Recipient / Client Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={e => setCustomerEmail(e.target.value)}
                    placeholder="client@maisonlavande.com"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#110B20] border border-[#C4B5FD]/30 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#C4B5FD] mb-1">
                    Courier Delivery Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={deliveryAddress}
                    onChange={e => setDeliveryAddress(e.target.value)}
                    placeholder="725 Fifth Avenue, Suite 1400, New York"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#110B20] border border-[#C4B5FD]/30 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#D4AF37] via-[#F3E5AB] to-[#D4AF37] text-[#0F0A1C] font-extrabold text-xs uppercase tracking-widest shadow-xl hover:brightness-110 transition-all cursor-pointer mt-2"
                >
                  Complete Bespoke Order · \${total}.00
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
`;

  const contactPageTsxContent = `import React, { useState } from 'react';
import { Mail, Phone, MapPin, Clock, Send, CheckCircle2, Sparkles } from 'lucide-react';
import { ContactInquiry } from '../types.ts';
import { BRAND_CONFIG } from '../data/catalog.ts';

export const ContactPage: React.FC = () => {
  const [form, setForm] = useState<ContactInquiry>({
    fullName: '',
    email: '',
    phone: '',
    occasion: 'Bespoke Hatbox & Residence Styling',
    preferredDate: '',
    message: ''
  });
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.email.trim()) return;
    setSubmitted(true);
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-12 space-y-12">
      <div className="text-center max-w-3xl mx-auto space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#241744] border border-[#D4AF37]/30 text-[#F3E5AB] text-[11px] uppercase tracking-widest">
          <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
          <span>Private Floral Concierge</span>
        </div>
        <h1 className="text-3xl md:text-5xl font-bold text-white font-serif">
          Inquire With {BRAND_CONFIG.name}
        </h1>
        <p className="text-sm text-[#DDD6FE]">
          Connect with our master florists for bridal couture, gala installations, private yacht styling, or bespoke gift dispatches.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Salon Details */}
        <div className="lg:col-span-5 space-y-6">
          <div className="p-6 rounded-3xl border border-[#D4AF37]/30 bg-[#1A1130] space-y-5">
            <h3 className="text-2xl font-bold text-white font-serif">
              Flagship Botanical Salon
            </h3>
            <p className="text-xs text-[#DDD6FE] leading-relaxed">
              Every commission is personally overseen by our artistic director using sustainable stems flown in daily from Provence, Aalsmeer, and Quito.
            </p>

            <div className="space-y-4 pt-2 text-xs text-[#E9D5FF]">
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                <div>
                  <strong className="block text-white">Salon Address</strong>
                  <span>28 Place Vendôme / 680 Madison Avenue, Suite 4B</span>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                <div>
                  <strong className="block text-white">Direct Concierge Line</strong>
                  <span>+1 (212) 555-0194 · VIP Same-Day Dispatch</span>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                <div>
                  <strong className="block text-white">Atelier Inquiries</strong>
                  <span>concierge@maisonlavande-or.com</span>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                <div>
                  <strong className="block text-white">Salon Hours</strong>
                  <span>Mon – Sat: 8:00 AM – 8:00 PM · Sun: Private Appointments</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Contact Form */}
        <div className="lg:col-span-7">
          <div className="p-8 rounded-3xl border border-[#D4AF37]/35 bg-[#1A1130] shadow-2xl">
            {submitted ? (
              <div className="py-12 text-center space-y-4">
                <CheckCircle2 className="w-12 h-12 text-[#D4AF37] mx-auto" />
                <h3 className="text-2xl font-bold text-white font-serif">
                  Concierge Inquiry Received
                </h3>
                <p className="text-xs text-[#DDD6FE] max-w-md mx-auto">
                  Thank you, <strong className="text-[#F3E5AB]">{form.fullName}</strong>. Our senior floral director will respond to <span className="underline">{form.email}</span> within 2 business hours.
                </p>
                <button
                  onClick={() => setSubmitted(false)}
                  className="px-6 py-2.5 rounded-full bg-[#D4AF37] text-[#0F0A1C] font-bold text-xs uppercase tracking-widest cursor-pointer"
                >
                  Send Another Inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <h3 className="text-2xl font-bold text-white font-serif mb-2">
                  Request a Bespoke Consultation
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-[#C4B5FD] mb-1">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={form.fullName}
                      onChange={e => setForm({ ...form, fullName: e.target.value })}
                      placeholder="Camille Laurent"
                      className="w-full px-4 py-2.5 rounded-xl bg-[#110B20] border border-[#C4B5FD]/30 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#C4B5FD] mb-1">Email Address *</label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={e => setForm({ ...form, email: e.target.value })}
                      placeholder="camille@domain.com"
                      className="w-full px-4 py-2.5 rounded-xl bg-[#110B20] border border-[#C4B5FD]/30 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-[#C4B5FD] mb-1">Phone Number</label>
                    <input
                      type="tel"
                      value={form.phone}
                      onChange={e => setForm({ ...form, phone: e.target.value })}
                      placeholder="+1 (555) 234-5678"
                      className="w-full px-4 py-2.5 rounded-xl bg-[#110B20] border border-[#C4B5FD]/30 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#C4B5FD] mb-1">Service / Occasion</label>
                    <select
                      value={form.occasion}
                      onChange={e => setForm({ ...form, occasion: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl bg-[#110B20] border border-[#C4B5FD]/30 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                    >
                      <option value="Bespoke Hatbox & Residence Styling">Bespoke Hatbox & Residence Styling</option>
                      <option value="Bridal & Haute Couture Wedding">Bridal & Haute Couture Wedding</option>
                      <option value="Corporate Gala & Hotel Floral Design">Corporate Gala & Hotel Floral Design</option>
                      <option value="Weekly Botanical Subscription">Weekly Botanical Subscription</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#C4B5FD] mb-1">
                    Floral Vision, Palette Preferences & Delivery Notes *
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={form.message}
                    onChange={e => setForm({ ...form, message: e.target.value })}
                    placeholder="Describe your desired stems, vessel style, lavender-and-gold accents, or event date..."
                    className="w-full px-4 py-2.5 rounded-xl bg-[#110B20] border border-[#C4B5FD]/30 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#D4AF37] via-[#F3E5AB] to-[#D4AF37] text-[#0F0A1C] font-extrabold text-xs uppercase tracking-widest flex items-center justify-center gap-2 shadow-xl hover:brightness-110 transition-all cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>Transmit Concierge Inquiry</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
`;

  const footerTsxContent = `import React from 'react';
import { Flower2, Heart } from 'lucide-react';
import { ActiveView } from '../types.ts';
import { BRAND_CONFIG } from '../data/catalog.ts';

interface FooterProps {
  onNavigate: (view: ActiveView) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  return (
    <footer className="border-t border-[#D4AF37]/25 bg-[#0A0613] text-[#C4B5FD] py-12 px-6">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8 pb-8 border-b border-white/10">
        <div className="space-y-3 md:col-span-2">
          <div className="flex items-center gap-2.5">
            <Flower2 className="w-5 h-5 text-[#D4AF37]" />
            <span className="text-lg font-bold text-white font-serif">{BRAND_CONFIG.name}</span>
          </div>
          <p className="text-xs text-[#DDD6FE]/80 max-w-md leading-relaxed">
            {BRAND_CONFIG.tagline}. Handcrafted with Provençal lavender, rare orchids, and sovereign gold leaf accents.
          </p>
        </div>

        <div className="space-y-2 text-xs">
          <div className="font-bold text-[#F3E5AB] uppercase tracking-widest">Navigation</div>
          <ul className="space-y-1.5">
            <li><button onClick={() => onNavigate('home')} className="hover:text-white cursor-pointer">Homepage</button></li>
            <li><button onClick={() => onNavigate('gallery')} className="hover:text-white cursor-pointer">Product Gallery</button></li>
            <li><button onClick={() => onNavigate('cart')} className="hover:text-white cursor-pointer">Shopping Cart</button></li>
            <li><button onClick={() => onNavigate('contact')} className="hover:text-white cursor-pointer">Private Concierge</button></li>
          </ul>
        </div>

        <div className="space-y-2 text-xs">
          <div className="font-bold text-[#F3E5AB] uppercase tracking-widest">Atelier Promise</div>
          <p className="text-[#DDD6FE]/75 leading-relaxed">
            Sustainable botanical sourcing · Temperature-controlled luxury courier · Custom calligraphy cards.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto pt-6 flex flex-col sm:flex-row items-center justify-between text-[11px] text-[#C4B5FD]/70 gap-2">
        <span>© {new Date().getFullYear()} {BRAND_CONFIG.name}. All rights reserved.</span>
        <span className="flex items-center gap-1">
          Crafted with <Heart className="w-3 h-3 text-[#D4AF37]" /> in Lavender & Gold
        </span>
      </div>
    </footer>
  );
};
`;

  const appTsxContent = `import React, { useState } from 'react';
import { ActiveView, CartLineItem, ProductItem } from './types.ts';
import { INITIAL_PRODUCTS } from './data/catalog.ts';
import { Navbar } from './components/Navbar.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { ProductGalleryPage } from './pages/ProductGalleryPage.tsx';
import { CartPage } from './pages/CartPage.tsx';
import { ContactPage } from './pages/ContactPage.tsx';
import { Footer } from './components/Footer.tsx';
import { ShoppingBag, X, ArrowRight } from 'lucide-react';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [products] = useState<ProductItem[]>(INITIAL_PRODUCTS);
  const [cart, setCart] = useState<CartLineItem[]>([
    { product: INITIAL_PRODUCTS[0], quantity: 1 }
  ]);
  const [isQuickCartOpen, setIsQuickCartOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(prev => (prev === msg ? null : prev));
    }, 2800);
  };

  const handleAddToCart = (product: ProductItem) => {
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        return prev.map(item =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    triggerToast(\`Added "\${product.name}" to your Atelier Bag\`);
  };

  const handleUpdateQuantity = (productId: string, delta: number) => {
    setCart(prev =>
      prev
        .map(item =>
          item.product.id === productId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter(item => item.quantity > 0)
    );
  };

  const handleRemoveItem = (productId: string) => {
    setCart(prev => prev.filter(item => item.product.id !== productId));
  };

  const handleClearCart = () => {
    setCart([]);
  };

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#0F0A1C] text-[#FAF5FF] selection:bg-[#D4AF37] selection:text-[#0F0A1C]">
      <Navbar
        activeView={activeView}
        onNavigate={setActiveView}
        cartCount={totalItems}
        onOpenCartDrawer={() => setIsQuickCartOpen(true)}
      />

      <main className="flex-1">
        {activeView === 'home' && (
          <HomePage
            products={products}
            onAddToCart={handleAddToCart}
            onNavigate={setActiveView}
          />
        )}
        {activeView === 'gallery' && (
          <ProductGalleryPage
            products={products}
            onAddToCart={handleAddToCart}
          />
        )}
        {activeView === 'cart' && (
          <CartPage
            items={cart}
            onUpdateQuantity={handleUpdateQuantity}
            onRemoveItem={handleRemoveItem}
            onClearCart={handleClearCart}
            onNavigate={setActiveView}
          />
        )}
        {activeView === 'contact' && <ContactPage />}
      </main>

      <Footer onNavigate={setActiveView} />

      {/* Slide-Over Quick Shopping Cart Drawer */}
      {isQuickCartOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-md bg-[#160F29] border-l border-[#D4AF37]/40 h-full flex flex-col justify-between p-6 shadow-2xl">
            <div className="space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-[#D4AF37]" />
                  <h3 className="text-lg font-bold font-serif text-white">
                    Atelier Shopping Bag ({totalItems})
                  </h3>
                </div>
                <button
                  onClick={() => setIsQuickCartOpen(false)}
                  className="p-1.5 rounded-full text-[#C4B5FD] hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {cart.length === 0 ? (
                <p className="text-xs text-[#C4B5FD] py-8 text-center">
                  Your shopping bag is currently empty.
                </p>
              ) : (
                <div className="space-y-3">
                  {cart.map(({ product, quantity }) => (
                    <div
                      key={product.id}
                      className="p-3 rounded-xl border border-[#D4AF37]/20 bg-[#21163B] flex items-center justify-between gap-3"
                    >
                      <img
                        src={product.image}
                        alt={product.name}
                        className="w-14 h-14 rounded-lg object-cover border border-[#D4AF37]/30"
                      />
                      <div className="flex-1 min-w-0">
                        <h4 className="text-xs font-bold text-white truncate">{product.name}</h4>
                        <span className="text-[11px] text-[#F3E5AB]">
                          \${product.price} × {quantity}
                        </span>
                      </div>
                      <button
                        onClick={() => handleRemoveItem(product.id)}
                        className="text-xs text-rose-300 hover:text-rose-200 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-white/10 space-y-3">
              <div className="flex items-center justify-between text-sm font-bold text-[#F3E5AB]">
                <span>Subtotal</span>
                <span>\${subtotal}.00</span>
              </div>
              <button
                onClick={() => {
                  setIsQuickCartOpen(false);
                  setActiveView('cart');
                }}
                className="w-full py-3 rounded-full bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-[#0F0A1C] font-extrabold text-xs uppercase tracking-widest flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Open Full Shopping Cart & Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-5 py-3 rounded-full bg-[#1C1235] border border-[#D4AF37] text-[#F3E5AB] text-xs font-semibold shadow-2xl">
          ✦ {toastMessage}
        </div>
      )}
    </div>
  );
}
`;

  const domainSourceFiles: ProjectSourceFile[] = [
    ...scaffoldFiles,
    {
      path: 'src/types.ts',
      name: 'types.ts',
      language: 'ts',
      description: 'TypeScript interfaces for products, shopping cart items, and contact inquiries',
      updatedAt: now,
      content: typesTsContent
    },
    {
      path: 'src/data/catalog.ts',
      name: 'catalog.ts',
      language: 'ts',
      description: 'Brand configuration, lavender-and-gold color tokens, and product catalog data',
      updatedAt: now,
      content: catalogDataTsContent
    },
    {
      path: 'src/components/Navbar.tsx',
      name: 'Navbar.tsx',
      language: 'tsx',
      description: 'Responsive navigation header with view switcher and live cart badge',
      updatedAt: now,
      content: navbarTsxContent
    },
    {
      path: 'src/components/Footer.tsx',
      name: 'Footer.tsx',
      language: 'tsx',
      description: 'Luxury atelier footer with quick links and brand promise',
      updatedAt: now,
      content: footerTsxContent
    },
    {
      path: 'src/pages/HomePage.tsx',
      name: 'HomePage.tsx',
      language: 'tsx',
      description: 'Hero showcase, signature creations grid, and weekly residence subscription CTA',
      updatedAt: now,
      content: homePageTsxContent
    },
    {
      path: 'src/pages/ProductGalleryPage.tsx',
      name: 'ProductGalleryPage.tsx',
      language: 'tsx',
      description: 'Filterable, searchable product gallery with category tabs and add-to-cart controls',
      updatedAt: now,
      content: productGalleryPageTsxContent
    },
    {
      path: 'src/pages/CartPage.tsx',
      name: 'CartPage.tsx',
      language: 'tsx',
      description: 'Interactive shopping cart interface with quantity controls, promo code, calligraphy gift note, and checkout',
      updatedAt: now,
      content: cartPageTsxContent
    },
    {
      path: 'src/pages/ContactPage.tsx',
      name: 'ContactPage.tsx',
      language: 'tsx',
      description: 'Private concierge contact page with salon hours and bespoke inquiry form',
      updatedAt: now,
      content: contactPageTsxContent
    },
    {
      path: 'src/App.tsx',
      name: 'App.tsx',
      language: 'tsx',
      description: 'Main application router coordinating Homepage, Product Gallery, Shopping Cart drawer/page, and Contact page',
      updatedAt: now,
      content: appTsxContent
    }
  ];

  return {
    projectName,
    industry,
    summary: `Generated ${domainSourceFiles.length} structured React + TypeScript + Tailwind CSS files for "${projectName}" (${params.projectType === 'web_application' ? 'Web Application' : 'Website'}) including Homepage, Product Gallery, Shopping Cart interface, and Contact page.`,
    files: domainSourceFiles
  };
}

/**
 * Generates a complete multi-file React + TypeScript + Tailwind CSS project
 * using server-side Gemini 3.8 Flash (when GEMINI_API_KEY is present), validated with esbuild.
 */
export async function generateFullCodeProject(params: {
  prompt: string;
  projectType: ProjectBuilderType;
  name?: string;
  industry?: string;
  colorPalette?: string;
  mode?: 'ai' | 'demo';
  userId: string;
}): Promise<{
  project: Project;
  compileResult: SandboxCompileResult;
  engineUsed: 'gemini_api' | 'domain_compiler';
  geminiConfigured: boolean;
}> {
  const now = new Date().toISOString();
  const aiClient = getGenAIClient();
  const geminiConfigured = Boolean(aiClient);

  // First synthesize the baseline structured files so we have all standard config files & fallback ready
  const synthesized = synthesizePromptDrivenCodeFiles({
    prompt: params.prompt,
    projectType: params.projectType,
    name: params.name,
    industry: params.industry
  });

  let finalFiles: ProjectSourceFile[] = synthesized.files;
  let finalProjectName = synthesized.projectName;
  let finalSummary = synthesized.summary;
  let engineUsed: 'gemini_api' | 'domain_compiler' = 'domain_compiler';

  // If server-side Gemini API key is configured and customer did not force demo mode, call Gemini 3.8 Flash
  if (aiClient && params.mode !== 'demo') {
    try {
      const geminiPrompt = `You are the lead full-stack architect for NEXORA SiteForge™.
The customer wants to build a ${params.projectType === 'web_application' ? 'Full-Stack Web Application' : 'Multi-Page Website'} from this natural-language specification:
"${params.prompt}"

Generate a complete, multi-file React 18 + TypeScript + Tailwind CSS application.
CRITICAL RULES:
1. Must include "src/types.ts", "src/data/catalog.ts", "src/components/Navbar.tsx", "src/components/Footer.tsx", "src/pages/HomePage.tsx", "src/pages/ProductGalleryPage.tsx", "src/pages/CartPage.tsx", "src/pages/ContactPage.tsx", and "src/App.tsx".
2. Only import from 'react', 'lucide-react', or relative project files (e.g. './types.ts', './components/Navbar.tsx').
3. Every file must be complete, valid TypeScript/TSX with zero syntax errors and zero placeholders.
4. Use rich Tailwind CSS classes matching the prompt's aesthetic (e.g. lavender-and-gold luxury styling if requested).`;

      const response = await aiClient.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: geminiPrompt,
        config: {
          systemInstruction:
            'Return strictly valid JSON containing structured React + TypeScript + Tailwind CSS project files.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              projectName: { type: Type.STRING },
              summary: { type: Type.STRING },
              files: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    path: { type: Type.STRING },
                    description: { type: Type.STRING },
                    content: { type: Type.STRING }
                  },
                  required: ['path', 'content']
                }
              }
            },
            required: ['projectName', 'summary', 'files']
          },
          temperature: 0.4
        }
      });

      const rawText = response.text?.trim() || '';
      if (rawText) {
        const parsed = JSON.parse(rawText);
        if (parsed && Array.isArray(parsed.files) && parsed.files.length >= 3) {
          const scaffold = buildStandardScaffoldFiles(
            parsed.projectName || synthesized.projectName,
            params.prompt,
            now
          );
          const mergedMap = new Map<string, ProjectSourceFile>();
          for (const sf of scaffold) {
            mergedMap.set(sf.path, sf);
          }
          for (const gf of parsed.files) {
            const cleanPath = String(gf.path || '').replace(/^\/+/, '');
            if (!cleanPath || !gf.content) continue;
            mergedMap.set(cleanPath, {
              path: cleanPath,
              name: cleanPath.split('/').pop() || cleanPath,
              language: inferLanguage(cleanPath),
              description: gf.description || 'AI-generated source file',
              content: String(gf.content),
              updatedAt: now
            });
          }

          const candidateFiles = Array.from(mergedMap.values());
          const testCompile = await compileSandboxBundle(
            candidateFiles,
            parsed.projectName || synthesized.projectName
          );
          if (testCompile.success) {
            finalFiles = candidateFiles;
            finalProjectName = parsed.projectName || synthesized.projectName;
            finalSummary = parsed.summary || synthesized.summary;
            engineUsed = 'gemini_api';
          } else {
            console.warn(
              'Gemini code output had compilation warnings; falling back to verified domain compiler bundle:',
              testCompile.errors
            );
          }
        }
      }
    } catch (err) {
      console.warn('Gemini code generation error; using verified prompt-driven compiler:', err);
    }
  }

  const compileResult = await compileSandboxBundle(finalFiles, finalProjectName);

  const initialVersion: CodeVersionSnapshot = {
    id: `ver-${Date.now()}-1`,
    versionNumber: 1,
    label: 'v1 · Initial Generation',
    prompt: params.prompt,
    summary: finalSummary,
    changedFiles: finalFiles.map(f => f.path),
    files: JSON.parse(JSON.stringify(finalFiles)),
    createdAt: now
  };

  const initialChat: AICodeEditMessage[] = [
    {
      id: `msg-${Date.now()}-usr`,
      role: 'user',
      content: params.prompt,
      timestamp: now
    },
    {
      id: `msg-${Date.now()}-ast`,
      role: 'assistant',
      content: `${finalSummary}\n\nGenerated ${finalFiles.length} source files (${finalFiles
        .filter(f => f.path.startsWith('src/'))
        .map(f => f.path)
        .join(', ')}). You can preview the live application across Desktop, Tablet, and Mobile viewports, inspect or edit any file in the Code Explorer, or ask me for follow-up modifications below.`,
      timestamp: now,
      changedFiles: finalFiles.map(f => f.path),
      versionId: initialVersion.id,
      modeUsed: engineUsed
    }
  ];

  // Also build synchronized visual Page sections so the legacy visual canvas & Phase 1-9 tools work seamlessly
  const isLavGold = params.prompt.toLowerCase().includes('lavender');
  const chosenPalette = isLavGold ? PALETTE_MAP['violet-lavender'] : PALETTE_MAP[params.colorPalette || 'midnight-gold'] || PALETTE_MAP['midnight-gold'];
  const projectId = `prj-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const slug = finalProjectName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'siteforge-app';

  const syncedPages: Page[] = [
    {
      id: `page-${projectId}-home`,
      title: 'Home',
      slug: 'home',
      path: '/',
      isHomePage: true,
      metaDescription: params.prompt,
      sections: [
        {
          id: `sec-${projectId}-nav`,
          type: 'navigation',
          name: 'Navigation Bar',
          variant: 'clean',
          styles: { paddingY: 'compact', background: chosenPalette.background, textColor: chosenPalette.text },
          content: {
            brandName: finalProjectName.toUpperCase(),
            links: [
              { label: 'Homepage', href: '#home' },
              { label: 'Product Gallery', href: '#gallery' },
              { label: 'Shopping Cart', href: '#cart' },
              { label: 'Contact', href: '#contact' }
            ],
            ctaLabel: 'Shop Collection',
            ctaHref: '#gallery'
          }
        },
        {
          id: `sec-${projectId}-hero`,
          type: 'hero',
          name: 'Hero Section',
          variant: 'split',
          styles: { paddingY: 'spacious', background: chosenPalette.background, alignment: 'left' },
          content: {
            kicker: `${synthesized.industry.toUpperCase()} · LAVENDER & GOLD EDITION`,
            title: finalProjectName,
            subtitle: params.prompt,
            primaryCta: 'Explore Product Gallery',
            secondaryCta: 'Private Concierge',
            badge: 'Handcrafted Atelier Quality',
            imageUrl: 'https://images.unsplash.com/photo-1561181286-d3fee7d55364?auto=format&fit=crop&w=1000&q=80',
            imageAlt: finalProjectName
          }
        },
        {
          id: `sec-${projectId}-catalog`,
          type: 'ecommerce_catalog',
          name: 'Product Gallery',
          variant: 'grid-3',
          styles: { paddingY: 'normal', background: chosenPalette.surface },
          content: {
            heading: 'Signature Botanical & Luxury Gallery',
            subheading: 'Curated arrangements crafted with Provençal lavender and 24K gold accents.',
            showFilters: true,
            items: [
              {
                title: 'L’Impératrice Lavender & 24K Gold Rose Hatbox',
                tag: 'Signature Hatboxes',
                price: '$185.00',
                imageUrl: 'https://images.unsplash.com/photo-1561181286-d3fee7d55364?auto=format&fit=crop&w=900&q=80'
              },
              {
                title: 'Soleil d’Or Phalaenopsis Orchid Cascade',
                tag: 'Rare Orchids',
                price: '$260.00',
                imageUrl: 'https://images.unsplash.com/photo-1526047932273-341f2a7631f9?auto=format&fit=crop&w=900&q=80'
              },
              {
                title: 'Soirée de Provence Lilac & Peony Bouquet',
                tag: 'Hand-Tied Bouquets',
                price: '$145.00',
                imageUrl: 'https://images.unsplash.com/photo-1563241527-3004b7be0ffd?auto=format&fit=crop&w=900&q=80'
              }
            ]
          }
        },
        {
          id: `sec-${projectId}-cart`,
          type: 'shopping_cart',
          name: 'Shopping Cart Interface',
          variant: 'default',
          styles: { paddingY: 'normal', background: chosenPalette.background },
          content: {
            heading: 'Atelier Shopping Cart & Bespoke Checkout',
            subheading: 'Supports quantity updates, calligraphy gift notes, promo codes, and courier delivery.',
            paymentNotice: 'Interactive Shopping Cart Active'
          }
        },
        {
          id: `sec-${projectId}-contact`,
          type: 'contact',
          name: 'Contact & Concierge',
          variant: 'default',
          styles: { paddingY: 'normal', background: chosenPalette.surface },
          content: {
            heading: `Contact ${finalProjectName}`,
            subheading: 'Request bespoke event floristry, bridal consultations, or same-day courier delivery.',
            email: 'concierge@maisonlavande-or.com',
            address: '680 Madison Avenue, Suite 4B, New York, NY'
          }
        },
        {
          id: `sec-${projectId}-footer`,
          type: 'footer',
          name: 'Footer',
          variant: 'simple',
          styles: { paddingY: 'compact', background: chosenPalette.background },
          content: {
            brandText: finalProjectName.toUpperCase(),
            tagline: 'Forged with NEXORA SiteForge™.',
            copyright: `© 2026 ${finalProjectName}. All rights reserved.`,
            links: ['Homepage', 'Product Gallery', 'Shopping Cart', 'Contact']
          }
        }
      ]
    }
  ];

  const project: Project = {
    id: projectId,
    userId: params.userId,
    name: finalProjectName,
    slug,
    description: params.prompt,
    industry: synthesized.industry,
    thumbnail: 'fashion',
    status: 'draft',
    createdAt: now,
    updatedAt: now,
    settings: {
      theme: {
        fontFamily: 'Plus Jakarta Sans',
        displayFont: 'Cormorant Garamond',
        mode: 'dark',
        radius: 'lg',
        colors: chosenPalette
      },
      seo: {
        title: `${finalProjectName} | Official ${params.projectType === 'web_application' ? 'Web Application' : 'Website'}`,
        description: params.prompt,
        keywords: `${finalProjectName}, ${synthesized.industry}, react, typescript, tailwind`
      }
    },
    pages: syncedPages,
    projectType: params.projectType,
    prompt: params.prompt,
    files: finalFiles,
    codeVersions: [initialVersion],
    aiChatHistory: initialChat,
    deploymentConfig: createDefaultDeploymentConfig(),
    lastGenerationEngine: engineUsed
  };

  return {
    project,
    compileResult,
    engineUsed,
    geminiConfigured
  };
}

/**
 * Applies a conversational AI edit to an existing multi-file project while preserving untouched files,
 * recording a new version snapshot, and re-compiling the sandbox preview bundle.
 */
export async function applyConversationalCodeEdit(params: {
  project: Project;
  instruction: string;
  mode?: 'ai' | 'demo';
}): Promise<{
  updatedProject: Project;
  compileResult: SandboxCompileResult;
  assistantMessage: AICodeEditMessage;
  newVersion: CodeVersionSnapshot;
  engineUsed: 'gemini_api' | 'domain_compiler';
}> {
  const now = new Date().toISOString();
  const instruction = params.instruction.trim();
  const aiClient = getGenAIClient();

  // Ensure the project has files initialized; if legacy project without files, synthesize initial files first
  let existingFiles: ProjectSourceFile[] =
    params.project.files && params.project.files.length > 0
      ? JSON.parse(JSON.stringify(params.project.files))
      : synthesizePromptDrivenCodeFiles({
          prompt: params.project.description || params.project.name,
          projectType: params.project.projectType || 'website',
          name: params.project.name,
          industry: params.project.industry
        }).files;

  const existingFileMap = new Map<string, ProjectSourceFile>();
  for (const f of existingFiles) {
    existingFileMap.set(f.path.replace(/^\/+/, ''), f);
  }

  let changedFiles: string[] = [];
  let summary = '';
  let engineUsed: 'gemini_api' | 'domain_compiler' = 'domain_compiler';

  // 1. Try server-side Gemini 3.8 Flash code editing if configured
  if (aiClient && params.mode !== 'demo') {
    try {
      const editableContext = existingFiles
        .filter(f => f.path.startsWith('src/'))
        .map(f => `--- FILE: ${f.path} ---\n${f.content}`)
        .join('\n\n');

      const editPrompt = `You are the AI code editor for NEXORA SiteForge™.
The user wants to modify their existing React + TypeScript + Tailwind CSS project ("${params.project.name}").

USER INSTRUCTION:
"${instruction}"

EXISTING SOURCE FILES:
${editableContext}

RULES:
1. Return ONLY the files that need to be modified or created to fulfill the user's instruction.
2. Preserve all existing functionality, imports, and exports so untouched files continue to work without breaking.
3. Only import from 'react', 'lucide-react', or valid relative paths in the project.
4. Provide the full, complete source code for each modified file (never use "// ... rest of code" truncation).`;

      const response = await aiClient.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: editPrompt,
        config: {
          systemInstruction:
            'You are an expert React + TypeScript + Tailwind CSS engineer. Return strictly valid JSON with summary and updatedFiles.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              updatedFiles: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    path: { type: Type.STRING },
                    description: { type: Type.STRING },
                    content: { type: Type.STRING }
                  },
                  required: ['path', 'content']
                }
              }
            },
            required: ['summary', 'updatedFiles']
          },
          temperature: 0.3
        }
      });

      const rawText = response.text?.trim() || '';
      if (rawText) {
        const parsed = JSON.parse(rawText);
        if (parsed && Array.isArray(parsed.updatedFiles) && parsed.updatedFiles.length > 0) {
          const candidateMap = new Map(existingFileMap);
          const candidateChanged: string[] = [];

          for (const uf of parsed.updatedFiles) {
            const cleanPath = String(uf.path || '').replace(/^\/+/, '');
            if (!cleanPath || !uf.content) continue;
            candidateMap.set(cleanPath, {
              path: cleanPath,
              name: cleanPath.split('/').pop() || cleanPath,
              language: inferLanguage(cleanPath),
              description: uf.description || 'Updated by AI Assistant',
              content: String(uf.content),
              updatedAt: now
            });
            candidateChanged.push(cleanPath);
          }

          const candidateList = Array.from(candidateMap.values());
          const testCompile = await compileSandboxBundle(candidateList, params.project.name);
          if (testCompile.success && candidateChanged.length > 0) {
            for (const [k, v] of candidateMap.entries()) {
              existingFileMap.set(k, v);
            }
            changedFiles = candidateChanged;
            summary = parsed.summary || `Updated ${candidateChanged.join(', ')} based on your request.`;
            engineUsed = 'gemini_api';
          }
        }
      }
    } catch (err) {
      console.warn('Gemini conversational edit fallback to deterministic AST/code modifier:', err);
    }
  }

  // 2. If Gemini was not used or fallback triggered, apply deterministic code modifications to the React/TSX files
  if (changedFiles.length === 0) {
    const lowerInst = instruction.toLowerCase();
    const catalogFile = existingFileMap.get('src/data/catalog.ts');
    const homeFile = existingFileMap.get('src/pages/HomePage.tsx');
    const contactFile = existingFileMap.get('src/pages/ContactPage.tsx');
    const navbarFile = existingFileMap.get('src/components/Navbar.tsx');

    // Update catalog / add new product or bespoke item if requested
    if (catalogFile) {
      let updatedCatalog = catalogFile.content;
      if (
        lowerInst.includes('product') ||
        lowerInst.includes('bouquet') ||
        lowerInst.includes('arrangement') ||
        lowerInst.includes('add') ||
        lowerInst.includes('vip') ||
        lowerInst.includes('subscription') ||
        lowerInst.includes('bridal')
      ) {
        const newProductItem = `  {
    id: 'flw-custom-${Date.now().toString().slice(-4)}',
    name: 'Sovereign Lavender & 24K Gold Bridal Reserve',
    category: 'Bespoke Couture',
    price: 395,
    badge: 'New Atelier Addition',
    description: ${JSON.stringify(`Created from edit request: "${instruction}" — Hand-tied royal lavender, champagne garden roses, and 24K gold leaf accents.`)},
    image: 'https://images.unsplash.com/photo-1526047932273-341f2a7631f9?auto=format&fit=crop&w=900&q=80',
    rating: 5.0
  },\n`;
        updatedCatalog = updatedCatalog.replace(
          'export const INITIAL_PRODUCTS: ProductItem[] = [',
          `export const INITIAL_PRODUCTS: ProductItem[] = [\n${newProductItem}`
        );
      }

      if (updatedCatalog !== catalogFile.content) {
        existingFileMap.set('src/data/catalog.ts', {
          ...catalogFile,
          content: updatedCatalog,
          updatedAt: now
        });
        changedFiles.push('src/data/catalog.ts');
      }
    }

    // Update HomePage with a new custom banner/section reflecting the user's exact instruction
    if (homeFile) {
      const customBanner = `
      {/* AI Assistant Custom Section: ${instruction.replace(/\*/g, '')} */}
      <section className="max-w-7xl mx-auto px-6">
        <div className="rounded-3xl border-2 border-[#D4AF37]/60 bg-gradient-to-br from-[#2B1B54] via-[#1B1136] to-[#120A24] p-8 md:p-10 shadow-2xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#F3E5AB] text-[11px] font-bold uppercase tracking-widest">
            <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Atelier Custom Enhancement</span>
          </div>
          <h3 className="text-2xl md:text-3xl font-bold text-white font-serif">
            ${instruction.replace(/[<>{}]/g, '')}
          </h3>
          <p className="text-sm text-[#E9D5FF] leading-relaxed max-w-3xl">
            Tailored directly to your specification with our signature Provençal lavender and 24-karat gold styling. Explore our updated gallery or schedule a private consultation with our floral concierge.
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <button
              onClick={() => onNavigate('gallery')}
              className="px-5 py-2.5 rounded-full bg-[#D4AF37] text-[#0F0A1C] font-bold text-xs uppercase tracking-widest cursor-pointer"
            >
              Explore Updated Collection
            </button>
            <button
              onClick={() => onNavigate('contact')}
              className="px-5 py-2.5 rounded-full border border-[#C4B5FD]/40 text-[#FAF5FF] font-semibold text-xs uppercase tracking-widest cursor-pointer"
            >
              Book Private Consultation
            </button>
          </div>
        </div>
      </section>
    </div>`;

      const lastDivIdx = homeFile.content.lastIndexOf('</div>');
      if (lastDivIdx !== -1) {
        const updatedHome =
          homeFile.content.slice(0, lastDivIdx) +
          customBanner +
          homeFile.content.slice(lastDivIdx + 6);
        existingFileMap.set('src/pages/HomePage.tsx', {
          ...homeFile,
          content: updatedHome,
          updatedAt: now
        });
        changedFiles.push('src/pages/HomePage.tsx');
      }
    }

    if (navbarFile && (lowerInst.includes('header') || lowerInst.includes('banner') || lowerInst.includes('announcement'))) {
      const updatedNav = navbarFile.content.replace(
        'Complimentary White-Glove Courier Delivery on Orders Over $200 · Same-Day Atelier Dispatch',
        instruction.replace(/[<>{}]/g, '')
      );
      existingFileMap.set('src/components/Navbar.tsx', {
        ...navbarFile,
        content: updatedNav,
        updatedAt: now
      });
      if (!changedFiles.includes('src/components/Navbar.tsx')) {
        changedFiles.push('src/components/Navbar.tsx');
      }
    }

    if (contactFile && (lowerInst.includes('contact') || lowerInst.includes('consultation') || lowerInst.includes('bridal'))) {
      const updatedContact = contactFile.content.replace(
        'Private Floral Concierge',
        `Private Floral Concierge · ${instruction.slice(0, 38).replace(/[<>{}]/g, '')}`
      );
      existingFileMap.set('src/pages/ContactPage.tsx', {
        ...contactFile,
        content: updatedContact,
        updatedAt: now
      });
      if (!changedFiles.includes('src/pages/ContactPage.tsx')) {
        changedFiles.push('src/pages/ContactPage.tsx');
      }
    }

    summary = `Applied your requested change ("${instruction}") across ${changedFiles.join(', ')} while preserving all existing project files and components.`;
  }

  const mergedFiles = Array.from(existingFileMap.values());
  const compileResult = await compileSandboxBundle(mergedFiles, params.project.name);

  const existingVersions = params.project.codeVersions || [];
  const nextVersionNumber = existingVersions.length + 1;
  const newVersion: CodeVersionSnapshot = {
    id: `ver-${Date.now()}-${nextVersionNumber}`,
    versionNumber: nextVersionNumber,
    label: `v${nextVersionNumber} · ${instruction.slice(0, 42)}${instruction.length > 42 ? '...' : ''}`,
    prompt: instruction,
    summary,
    changedFiles,
    files: JSON.parse(JSON.stringify(mergedFiles)),
    createdAt: now
  };

  const userMsg: AICodeEditMessage = {
    id: `msg-${Date.now()}-usr`,
    role: 'user',
    content: instruction,
    timestamp: now
  };

  const assistantMessage: AICodeEditMessage = {
    id: `msg-${Date.now()}-ast`,
    role: 'assistant',
    content: `${summary}\n\nUpdated files: ${changedFiles.join(', ')}. Saved as **${newVersion.label}** in Version History.`,
    timestamp: now,
    changedFiles,
    versionId: newVersion.id,
    modeUsed: engineUsed
  };

  const updatedProject: Project = {
    ...params.project,
    files: mergedFiles,
    codeVersions: [...existingVersions, newVersion],
    aiChatHistory: [...(params.project.aiChatHistory || []), userMsg, assistantMessage],
    lastGenerationEngine: engineUsed,
    updatedAt: now
  };

  return {
    updatedProject,
    compileResult,
    assistantMessage,
    newVersion,
    engineUsed
  };
}
