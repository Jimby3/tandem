import { spawn } from 'child_process';
import { Router } from 'express';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

router.post('/promote-to-prod', authenticateToken, async (req, res) => {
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
    // Step 1: Build the frontend-prod container
    const buildChild = spawn('docker-compose', [
      'build',
      'frontend-prod'
    ], {
      cwd: process.env.PROJECT_ROOT || '/home/jimby/tandem',
      stdio: ['ignore', 'pipe', 'pipe']
    });

    let completed = false;
    let stdout = '';
    let stderr = '';

    buildChild.stdout.on('data', (data) => {
      stdout += data.toString();
      console.log('[docker-compose build]', data.toString().trim());
    });

    buildChild.stderr.on('data', (data) => {
      stderr += data.toString();
      console.error('[docker-compose build error]', data.toString().trim());
    });

    buildChild.on('error', (error) => {
      if (!completed) {
        completed = true;
        console.error('Failed to start docker-compose build:', error);
        reject(new Error(`Failed to execute docker-compose build: ${error.message}`));
      }
    });

    buildChild.on('close', (code) => {
      if (!completed && code === 0) {
        // Build succeeded, now restart the container
        console.log('Build successful, restarting frontend-prod...');
        const restartChild = spawn('docker-compose', [
          'restart',
          'frontend-prod'
        ], {
          cwd: process.env.PROJECT_ROOT || '/home/jimby/tandem',
          stdio: ['ignore', 'pipe', 'pipe']
        });

        restartChild.stdout.on('data', (data) => {
          stdout += data.toString();
          console.log('[docker-compose restart]', data.toString().trim());
        });

        restartChild.stderr.on('data', (data) => {
          stderr += data.toString();
          console.error('[docker-compose restart error]', data.toString().trim());
        });

        restartChild.on('error', (error) => {
          if (!completed) {
            completed = true;
            console.error('Failed to restart frontend-prod:', error);
            reject(new Error(`Failed to restart frontend-prod: ${error.message}`));
          }
        });

        restartChild.on('close', (restartCode) => {
          if (!completed) {
            completed = true;
            if (restartCode === 0) {
              console.log('Prod deployment successful');
              resolve({ stdout, stderr });
            } else {
              reject(new Error(`docker-compose restart failed with code ${restartCode}: ${stderr}`));
            }
          }
        });

        // Timeout after 2 minutes for restart
        setTimeout(() => {
          if (!completed) {
            completed = true;
            restartChild.kill();
            reject(new Error('Restart timeout'));
          }
        }, 2 * 60 * 1000);
      } else if (!completed) {
        completed = true;
        reject(new Error(`docker-compose build failed with code ${code}: ${stderr}`));
      }
    });

    // Timeout after 5 minutes for build
    setTimeout(() => {
      if (!completed && !buildChild.killed) {
        completed = true;
        buildChild.kill();
        reject(new Error('Build timeout'));
      }
    }, 5 * 60 * 1000);
  });
}

export default router;
