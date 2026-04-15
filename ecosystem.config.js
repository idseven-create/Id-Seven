module.exports = {
  apps: [{
    name: 'idmedic',
    script: 'server.ts',
    interpreter: 'npx',
    interpreter_args: 'tsx',
    cwd: '/home/user/webapp',
    watch: false,
    env: {
      NODE_ENV: 'development',
      PORT: 3000
    },
    max_memory_restart: '512M',
    error_file: '/tmp/pm2-err.log',
    out_file: '/tmp/pm2-out.log',
    autorestart: true,
    restart_delay: 1000
  }]
};
