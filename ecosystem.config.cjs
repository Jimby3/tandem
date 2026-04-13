module.exports = {
  apps: [
    {
      name: 'tandem',
      cwd: '.',
      script: 'npm',
      args: 'run dev',
      watch: false, // Vite HMR handles hot reload
      env: {
        NODE_ENV: 'development',
      },
    },
  ],
};
