import { spawn } from 'child_process';
import { Router } from 'express';

const router = Router();

router.post('/promote-to-prod', async (req, res) => {
  try {
    // Rebuild the prod frontend container and restart
    await rebuildProdContainer();

    res.json({
      success: true,
      message: 'Prod deployment started. Check the app in a few moments.'
    });
  } catch (error) {
    console.error('Promote failed:', error);
    res.status(500).json({
      success: false,
      message: 'Promote failed: ' + error.message
    });
  }
});

function rebuildProdContainer() {
  return new Promise((resolve, reject) => {
    // Run: docker-compose up -d --build frontend-prod
    const child = spawn('docker-compose', [
      'up',
      '-d',
      '--build',
      'frontend-prod'
    ], {
      cwd: process.env.PROJECT_ROOT || '/home/jimby/tandem',
      stdio: ['ignore', 'pipe', 'pipe']
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (data) => {
      stdout += data.toString();
      console.log('[docker-compose]', data.toString().trim());
    });

    child.stderr.on('data', (data) => {
      stderr += data.toString();
      console.error('[docker-compose error]', data.toString().trim());
    });

    child.on('error', (error) => {
      console.error('Failed to start docker-compose process:', error);
      reject(new Error(`Failed to execute docker-compose: ${error.message}`));
    });

    child.on('close', (code) => {
      if (code === 0) {
        console.log('Prod deployment successful');
        resolve({ stdout, stderr });
      } else {
        reject(new Error(`docker-compose exited with code ${code}: ${stderr}`));
      }
    });

    // Timeout after 5 minutes
    setTimeout(() => {
      child.kill();
      reject(new Error('Deployment timeout'));
    }, 5 * 60 * 1000);
  });
}

export default router;
