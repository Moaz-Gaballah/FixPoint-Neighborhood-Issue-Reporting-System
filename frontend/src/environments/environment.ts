/**
 * Development environment configuration
 * Used when running: ng serve
 */
export const environment = {
  production: false,
  apiUrl: 'http://localhost:8080',
  features: {
    enableOAuth: true,
    enableAnalytics: false
  }
};
