import Constants from 'expo-constants';

// Deployment-specific values come from app.json `extra`, never from literals in components.
const extra = (Constants.expoConfig?.extra ?? {}) as { repoUrl?: string };
export const REPO_URL: string = extra.repoUrl ?? '';
