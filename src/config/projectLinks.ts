export const PROJECT_LINKS = {
  liveDemoUrl: (import.meta.env.VITE_LIVE_DEMO_URL as string | undefined)?.trim() || '',
  githubRepoUrl: (import.meta.env.VITE_GITHUB_REPO_URL as string | undefined)?.trim() || '',
  liveDemoPlaceholder: '<PUBLISHED_APP_URL>',
  githubRepoPlaceholder: '<GITHUB_REPOSITORY_URL>',
};

export function isConfiguredUrl(url: string): boolean {
  return Boolean(url && /^https?:\/\//i.test(url) && !url.includes('<') && !url.includes('>'));
}
