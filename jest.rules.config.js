/**
 * Security-rules tests. Run against the local emulator:
 *   npm run test:rules
 * (wraps jest in `firebase emulators:exec` so the emulator lifecycle is managed)
 */
module.exports = {
  preset: 'jest-expo/node',
  testMatch: ['<rootDir>/firebase/tests/**/*.test.@(ts|js)'],
  testTimeout: 20000,
};
