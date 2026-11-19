/**
 * Production environment configuration
 * Used when running: ng build --configuration production
 */
export const environment = {
  production: true,
  apiUrl: 'https://api.fixpoint.com',  // TODO: Replace with your production API URL
  features: {
    enableOAuth: true,
    enableAnalytics: true
  }
};
