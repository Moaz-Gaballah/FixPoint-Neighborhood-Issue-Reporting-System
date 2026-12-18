/** Production build: API calls go to the same origin and are proxied by nginx. */
export const environment = {
  production: true,
  apiUrl: '',
  features: {
    enableOAuth: true,
    enableAnalytics: true
  }
};
