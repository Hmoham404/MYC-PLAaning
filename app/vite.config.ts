import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
// Tests always run in local mode: the developer's .env.local (online Supabase, open mode) must not leak into them.
export default defineConfig({plugins:[react()],build:{chunkSizeWarningLimit:1500},test:{env:{VITE_SUPABASE_URL:'',VITE_SUPABASE_ANON_KEY:'',VITE_PLANY_OPEN:''}}});
