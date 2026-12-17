module.exports = {
  apps: [
    {
      name: "guildmas-village-18003",
      cwd: __dirname,
      script: "node",
      args: ["scripts/dev-server.mjs"],
      interpreter: "none",
      windowsHide: true,
      env: {
        NODE_ENV: "development",
        HOST: "127.0.0.1",
        PORT: "18003"
      },
      autorestart: false,
      watch: false,
      max_restarts: 0
    }
  ]
};
