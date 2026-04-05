import {
  scoreActivity,
  getActivityScores,
  getReadyToScoreActivities,
  getSentPendingActivities,
} from '../services/scoreService.js';

/**
 * POST /scores/activity/:activityId
 * Body: { score }
 * Score an activity. Automatically transitions the activity to 'ReadyForSchedule'
 * when both users have scored.
 */
export async function postScore(req, res, next) {
  try {
    const activityId = parseInt(req.params.activityId, 10);
    const userId = req.user.id;
    const score = req.body.score;

    if (!Number.isInteger(score)) {
      return res.status(400).json({ error: 'score must be an integer' });
    }

    const { scoreRecord, activity, bothScored } = await scoreActivity(activityId, userId, score);

    // Broadcast Socket.io event so the other user gets a live update
    const io = req.app.get('io');
    if (io) {
      io.emit('activityScored', { activityId, activity });
    }

    return res.status(200).json({ score: scoreRecord, activity, bothScored });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /scores/activity/:activityId
 * Get scores for an activity.
 * Returns both scores + average once both users have scored; otherwise only
 * returns the requesting user's own score.
 */
export async function getScores(req, res, next) {
  try {
    const activityId = parseInt(req.params.activityId, 10);
    const userId = req.user.id;

    const data = await getActivityScores(activityId, userId);
    return res.json(data);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /scores/ready
 * Get activities in 'ReadyForScoring' status that the current user has not yet scored.
 */
export async function getReadyActivities(req, res, next) {
  try {
    const userId = req.user.id;
    const activities = await getReadyToScoreActivities(userId);
    return res.json({ activities });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /scores/sent-pending
 * Get activities this user created and scored, still awaiting partner score.
 */
export async function getSentPendingActivitiesController(req, res, next) {
  try {
    const userId = req.user.id;
    const activities = await getSentPendingActivities(userId);
    return res.json({ activities });
  } catch (err) {
    next(err);
  }
}
