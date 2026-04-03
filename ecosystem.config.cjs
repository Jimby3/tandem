module.exports = {
  apps: [
    {
      name: 'tandem-backend',
      cwd: './backend',
      script: 'npm',
      args: 'run dev',
      watch: false, // nodemon handles hot reload
      env: {
        NODE_ENV: 'development',
      },
    },
    {
      name: 'tandem-frontend',
      cwd: './frontend',
      script: 'npm',
      args: 'run dev',
      watch: false, // Vite handles hot reload
      env: {
        NODE_ENV: 'development',
      },
    },
  ],
};
