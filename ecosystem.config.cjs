// PM2 process file for the VPS: pm2 start ecosystem.config.cjs && pm2 save
// One instance on purpose: Next.js keeps its data cache in memory per process,
// and admin changes (settings, categories) clear that cache instantly only in a single process.
module.exports = {
  apps: [
    {
      name: "china-to-bd",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000",
      cwd: __dirname,
      instances: 1,
      exec_mode: "fork",
      max_memory_restart: "700M",
      env: { NODE_ENV: "production" },
    },
  ],
};
