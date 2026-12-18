/** Staging build: API calls go to the same origin and are proxied by nginx. */
export const environment = {
  production: false,
  apiUrl: '',
  features: {
    enableOAuth: true,
    enableAnalytics: true
  }
};
