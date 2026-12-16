import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const demo = path.dirname(fileURLToPath(import.meta.url));
export default defineConfig({
  base: './',
  plugins: [{
    name: 'sipro-demo-data',
    enforce: 'pre',
    resolveId(source) {
      if (/^(?:\.\.?\/)+lib\/supabase$/.test(source)) return path.join(demo, 'mockSupabase.ts');
      if (/^(?:\.\.?\/)+lib\/secureSession$/.test(source)) return path.join(demo, 'mockSession.ts');
      if (source === '@capacitor-mlkit/barcode-scanning') return path.join(demo, 'mockScanner.ts');
    },
    transform(code, id) {
      if (id.replace(/\\/g, '/').endsWith('/src/App.tsx')) {
        return {
          code: "import { DemoUsers } from '../demo/DemoUsers';\n" + code.replace(
            "const [email, setEmail] = useState(''); const [password, setPassword] = useState('');",
            "const [email, setEmail] = useState('demo@sipro.local'); const [password, setPassword] = useState('Demo1234');"
          ).replace(
            "pages[screen as Exclude<Screen, 'users'>]",
            "screen === 'users' ? <DemoUsers onBack={() => setScreen('dashboard')} /> : pages[screen as Exclude<Screen, 'users'>]"
          ),
          map: null
        };
      }
    }
  }, react()],
  build: {
    target: 'es2022',
    assetsInlineLimit: 10000000,
    rollupOptions: { input: path.join(demo, 'index.html'), output: { inlineDynamicImports: true } }
  }
});
