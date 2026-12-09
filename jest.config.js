module.exports = {
  preset: 'jest-expo',
  setupFiles: ['<rootDir>/jest.setup-env.js', 'react-native-gesture-handler/jestSetup'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup-after-env.js'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    // The per-icon imports resolve to ES modules, which Jest cannot load. Use the CommonJS build in tests.
    '^lucide-react-native/icons/(.*)$': '<rootDir>/node_modules/lucide-react-native/dist/cjs/icons/$1.js',
  },
};
