export const exportBackupFixture = {
  activities: [
    {
      id: 101,
      title: 'Museum date',
      description: 'Visit the modern art wing',
      effort_level: 'Low',
      location_type: 'Indoor',
      distance_miles: 4.5,
      duration_minutes: 120,
      address: '123 Main St',
      privacy: 'Shared',
      status: 'Done',
      created_by_user_id: 1,
      is_repeatable: false,
      links: ['https://example.com/museum'],
      created_at: '2026-04-01T10:00:00.000Z',
      updated_at: '2026-04-02T11:00:00.000Z',
      tags: ['Culture', 'Date Night'],
    },
  ],
  scheduledActivities: [
    {
      id: 201,
      activity_id: 101,
      proposed_by_user_id: 1,
      proposed_time: '2026-04-03T18:00:00.000Z',
      end_time: '2026-04-03T20:00:00.000Z',
      confirmed_by_user_id: 2,
      confirmed_at: '2026-04-02T12:00:00.000Z',
      status: 'Done',
      calendar_event_id: 'evt_123',
      created_at: '2026-04-02T12:00:00.000Z',
      updated_at: '2026-04-03T20:01:00.000Z',
    },
  ],
  activityScores: [
    {
      id: 301,
      activity_id: 101,
      user_id: 1,
      score: 90,
      created_at: '2026-04-01T11:00:00.000Z',
      updated_at: '2026-04-01T11:00:00.000Z',
    },
    {
      id: 302,
      activity_id: 101,
      user_id: 2,
      score: 88,
      created_at: '2026-04-01T11:05:00.000Z',
      updated_at: '2026-04-01T11:05:00.000Z',
    },
  ],
  completionLog: [
    {
      id: 401,
      activity_id: 101,
      completed_at: '2026-04-03T20:00:00.000Z',
    },
  ],
  rememberEntries: [
    {
      id: 501,
      user_id: 1,
      key: 'Favorite snack',
      value: 'Dark chocolate',
      category: 'Food',
      privacy: 'Shared',
      created_at: '2026-04-01T09:00:00.000Z',
      updated_at: '2026-04-01T09:00:00.000Z',
    },
  ],
};

export default exportBackupFixture;
