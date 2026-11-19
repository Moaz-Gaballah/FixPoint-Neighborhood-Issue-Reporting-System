/**
 * Staging environment configuration
 * Used when running: ng build --configuration staging
 */
export const environment = {
  production: false,
  apiUrl: 'https://staging-api.fixpoint.com',  // TODO: Replace with your staging API URL
  features: {
    enableOAuth: true,
    enableAnalytics: true
  }
};
