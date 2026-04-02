import { useState, useEffect } from 'react';

/**
 * Custom hook for countdown timer
 * @param {string|Date} targetDate - The target date/time to count down to
 * @returns {Object} - { days, hours, minutes, seconds, formattedTime, isExpired }
 */
export function useCountdown(targetDate) {
  const [timeRemaining, setTimeRemaining] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    formattedTime: '',
    isExpired: false,
  });

  useEffect(() => {
    if (!targetDate) {
      setTimeRemaining({
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
        formattedTime: '',
        isExpired: true,
      });
      return;
    }

    const calculateTimeRemaining = () => {
      const now = new Date().getTime();
      const target = new Date(targetDate).getTime();
      const distance = target - now;

      if (distance <= 0) {
        setTimeRemaining({
          days: 0,
          hours: 0,
          minutes: 0,
          seconds: 0,
          formattedTime: 'Time has passed',
          isExpired: true,
        });
        return;
      }

      const days = Math.floor(distance / (1000 * 60 * 60 * 24));
      const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((distance % (1000 * 60)) / 1000);

      // Format the time string based on what units are significant
      let formatted = '';
      if (days > 0) {
        formatted = `${days} day${days > 1 ? 's' : ''}, ${hours} hour${hours !== 1 ? 's' : ''}`;
      } else if (hours > 0) {
        formatted = `${hours} hour${hours !== 1 ? 's' : ''}, ${minutes} minute${minutes !== 1 ? 's' : ''}`;
      } else if (minutes > 0) {
        formatted = `${minutes} minute${minutes !== 1 ? 's' : ''}`;
      } else {
        formatted = `${seconds} second${seconds !== 1 ? 's' : ''}`;
      }

      setTimeRemaining({
        days,
        hours,
        minutes,
        seconds,
        formattedTime: formatted,
        isExpired: false,
      });
    };

    // Calculate immediately
    calculateTimeRemaining();

    // Update every second
    const interval = setInterval(calculateTimeRemaining, 1000);

    return () => clearInterval(interval);
  }, [targetDate]);

  return timeRemaining;
}
