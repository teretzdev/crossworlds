import { defineConfig } from 'vite';

const allowedHosts = [
  '9qh7iefcks-3000.agent37.app',
  'pv-193c0c48eb18-agent37-c6e71699-0a66-4225-94aa-2f30fa91d9b4.freebuff.site',
];

export default defineConfig({
  server: { host: '0.0.0.0', port: 3000, allowedHosts },
  preview: { host: '0.0.0.0', port: 3000, allowedHosts },
});
