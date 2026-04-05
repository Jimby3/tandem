import { useEffect, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { io } from 'socket.io-client';
import { addNotification } from '../store/slices/notificationsSlice';
import { createActivity, updateActivity, deleteActivity } from '../store/slices/activitiesSlice';
import {
  socketProposed,
  socketConfirmed,
  socketCancelled,
  socketDeclined,
  socketAutoCompleted,
  socketProposalExpired,
} from '../store/slices/scheduleSlice';
import { socketCreated, socketUpdated, socketDeleted } from '../store/slices/rememberSlice';
import {
  socketSessionCreated,
  socketSessionJoined,
  socketVoteCast,
  socketSessionComplete,
  socketBothDone,
  socketTournamentStarted,
  socketTournamentVote,
  socketTournamentSplit,
  socketTournamentAdvance,
  socketTournamentComplete,
} from '../store/slices/tinderSlice';
import {
  socketDeletionRequested,
  socketDeletionApproved,
  socketDeletionRejected,
  socketDeletionCancelled,
} from '../store/slices/deletionRequestsSlice';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || '';

export default function useSocket(token, userId) {
  const dispatch = useDispatch();
  const socketRef = useRef(null);

  useEffect(() => {
    if (!token || !userId) {
      // Not logged in — disconnect if a socket exists
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      return;
    }

    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('identify', userId);
    });

    // ── Activity events ──────────────────────────────────────────────────────

    socket.on('activityCreated', (activity) => {
      dispatch(createActivity.fulfilled(activity, '', activity));
    });

    socket.on('activityUpdated', (activity) => {
      dispatch(updateActivity.fulfilled(activity, '', activity));
    });

    socket.on('activityDeleted', ({ id }) => {
      dispatch(deleteActivity.fulfilled(id, '', id));
    });

    socket.on('activityScored', (activity) => {
      dispatch(updateActivity.fulfilled(activity, '', activity));
    });

    // ── Schedule events ──────────────────────────────────────────────────────

    socket.on('scheduleProposed', (schedule) => {
      dispatch(socketProposed(schedule));
      dispatch(
        addNotification({
          type: 'info',
          message: `New activity proposed: ${schedule.activity_title || 'an activity'}`,
        })
      );
    });

    socket.on('scheduleConfirmed', (schedule) => {
      dispatch(socketConfirmed(schedule));
      dispatch(
        addNotification({
          type: 'success',
          message: `Activity confirmed: ${schedule.activity_title || 'an activity'}`,
        })
      );
    });

    socket.on('scheduleCancelled', (schedule) => {
      dispatch(socketCancelled(schedule));
      dispatch(
        addNotification({
          type: 'info',
          message: `Activity cancelled: ${schedule.activity_title || 'an activity'}`,
        })
      );
    });

    socket.on('scheduleDeclined', (schedule) => {
      dispatch(socketDeclined(schedule));
      dispatch(
        addNotification({
          type: 'info',
          message: `Activity declined: ${schedule.activity_title || 'an activity'}`,
        })
      );
    });

    socket.on('scheduleAutoCompleted', (payload) => {
      dispatch(socketAutoCompleted(payload));
      dispatch(
        addNotification({
          type: 'success',
          message: `Activity completed: ${payload?.activityTitle || 'an activity'}`,
        })
      );
    });

    socket.on('scheduleDone', (payload) => {
      dispatch(socketAutoCompleted(payload));
      dispatch(
        addNotification({
          type: 'success',
          message: `Activity marked done: ${payload?.activityTitle || 'an activity'}`,
        })
      );
    });

    socket.on('schedulesAutoCompleted', ({ count }) => {
      if (count > 0) {
        dispatch(
          addNotification({
            type: 'info',
            message: `${count} schedule${count > 1 ? 's were' : ' was'} auto-completed`,
          })
        );
      }
    });

    socket.on('proposalsExpired', (payload) => {
      dispatch(socketProposalExpired(payload));
      const count = payload?.count || payload?.expired?.length || 0;
      if (count > 0) {
        dispatch(
          addNotification({
            type: 'info',
            message: `${count} schedule proposal${count > 1 ? 's' : ''} expired`,
          })
        );
      }
    });

    // ── Remember events ──────────────────────────────────────────────────────

    socket.on('rememberCreated', (entry) => {
      dispatch(socketCreated(entry));
    });

    socket.on('rememberUpdated', (entry) => {
      dispatch(socketUpdated(entry));
    });

    socket.on('rememberDeleted', ({ id }) => {
      dispatch(socketDeleted(id));
    });

    // ── Tinder events ────────────────────────────────────────────────────────

    socket.on('tinderSessionCreated', (session) => {
      dispatch(socketSessionCreated(session));
    });

    socket.on('tinderSessionJoined', (session) => {
      dispatch(socketSessionJoined(session));
    });

    socket.on('tinderVoteCast', (data) => {
      dispatch(socketVoteCast(data));
    });

    socket.on('tinderSessionComplete', (session) => {
      dispatch(socketSessionComplete(session));
    });

    socket.on('tinderBothDone', (session) => {
      dispatch(socketBothDone(session));
    });

    socket.on('tinderTournamentStarted', (session) => {
      dispatch(socketTournamentStarted(session));
    });

    socket.on('tinderTournamentVote', (session) => {
      dispatch(socketTournamentVote(session));
    });

    socket.on('tinderTournamentSplit', (session) => {
      dispatch(socketTournamentSplit(session));
    });

    socket.on('tinderTournamentAdvance', (session) => {
      dispatch(socketTournamentAdvance(session));
    });

    socket.on('tinderTournamentComplete', (session) => {
      dispatch(socketTournamentComplete(session));
    });

    // ── Deletion request events ──────────────────────────────────────────────

    socket.on('deletionRequested', (request) => {
      dispatch(socketDeletionRequested(request));
    });

    socket.on('deletionApproved', (data) => {
      dispatch(socketDeletionApproved(data));
    });

    socket.on('deletionRejected', (request) => {
      dispatch(socketDeletionRejected(request));
    });

    socket.on('deletionCancelled', (request) => {
      dispatch(socketDeletionCancelled(request));
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token, userId, dispatch]);
}
