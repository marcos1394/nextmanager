import 'dotenv/config';

export default ({ config }) => ({
  ...config,

  extra: {
    ...config.extra,
    API_URL: process.env.API_URL,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  },

  plugins: [
    [
      "expo-build-properties",
      {
        "android": {
          "kotlinVersion": "2.1.20",
          "compileSdkVersion": 36,
          "targetSdkVersion": 36,
          "buildToolsVersion": "36.0.0"
        }
      }
    ],
    [
      "@stripe/stripe-react-native",
      {
        "merchantIdentifier": "merchant.com.nextmanager.app",
        "enableGooglePay": false
      }
    ],
    "expo-secure-store",
    "expo-asset",
    "expo-font"
  ],
});