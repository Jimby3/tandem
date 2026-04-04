import { buildExportPayload, restoreFromPayload } from '../services/backupService.js';

function getStatusCode(err) {
  return err.statusCode || err.status || 500;
}

export async function exportData(req, res, next) {
  try {
    const payload = await buildExportPayload(req.user.id);
    return res.json(payload);
  } catch (err) {
    return next(err);
  }
}

export async function restoreData(req, res, next) {
  try {
    const result = await restoreFromPayload(req.body, req.user.id);
    return res.json({
      status: 'ok',
      ...result,
    });
  } catch (err) {
    const status = getStatusCode(err);
    if (status >= 400 && status < 500) {
      return res.status(status).json({ error: err.message });
    }
    return next(err);
  }
}
