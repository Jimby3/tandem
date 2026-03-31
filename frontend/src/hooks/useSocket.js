import { useEffect, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { io } from 'socket.io-client';
import { addNotification } from '../store/slices/notificationsSlice';
import { createActivity, updateActivity, deleteActivity } from '../store/slices/activitiesSlice';
import { socketProposed, socketConfirmed, socketCancelled } from '../store/slices/scheduleSlice';
import { socketCreated, socketUpdated, socketDeleted } from '../store/slices/rememberSlice';
import {
  socketSessionCreated,
  socketSessionJoined,
  socketVoteCast,
  socketSessionComplete,
} from '../store/slices/tinderSlice';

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

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token, userId, dispatch]);
}
