import type { Filters, NotificationPrefs } from '../types';

export const DEFAULT_NOTIFICATIONS: NotificationPrefs = { enabled: true, categories: [], breakingOnly: false, haptic: true, quietHours: false, push: false };
export const DEFAULT_FILTERS: Filters = { category: null, windowHours: 72, sources: [], sort: 'latest', lang: 'all' };
