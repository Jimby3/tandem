export function matchesActivityFilters(activity, filters = {}) {
  if (!activity) return false;

  if (filters.search) {
    const q = String(filters.search).toLowerCase();
    const title = String(activity.title || '').toLowerCase();
    const description = String(activity.description || '').toLowerCase();
    if (!title.includes(q) && !description.includes(q)) {
      return false;
    }
  }

  if (filters.effort && activity.effort_level !== filters.effort) {
    return false;
  }

  if (filters.location && activity.location_type !== filters.location) {
    return false;
  }

  if (filters.tags && filters.tags.length > 0) {
    const actTags = activity.tags || [];
    if (!filters.tags.some((tag) => actTags.includes(tag))) {
      return false;
    }
  }

  return true;
}

export function filterActivitiesForWeView(items = [], filters = {}) {
  return items.filter((activity) => {
    if (activity.status === 'ReadyForScoring' || activity.status === 'Archived') return false;
    return matchesActivityFilters(activity, filters);
  });
}

export function filterActivitiesForRightNow(items = [], filters = {}) {
  return items.filter((activity) => {
    if (activity.status === 'Archived' || activity.status === 'Scheduled') return false;
    return matchesActivityFilters(activity, {
      effort: filters.effort_level || null,
      location: filters.location_type || null,
      tags: filters.tags || [],
      search: '',
    });
  });
}
