// The window's code, one file. The engine stays outside it, so the window and the exporter run the very same copy.
import { build, context } from 'esbuild';
const o = { entryPoints: ['ui/src/app.tsx'], outfile: 'build/app.js', bundle: true, format: 'esm', target: 'chrome140', jsx: 'automatic', minify: !process.argv.includes('--watch'), define: { 'process.env.NODE_ENV': '"production"' }, loader: { '.svg': 'dataurl' }, external: ['/engine/*', '/library/*'], logLevel: 'info' };
if (process.argv.includes('--watch')) await (await context(o)).watch(); else await build(o);
