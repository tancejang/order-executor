export default {
  preset: 'ts-jest/presets/default-esm', // enables ESM + TypeScript
  testEnvironment: 'node',
  extensionsToTreatAsEsm: ['.ts'],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1', // fixes ESM import paths
  },
};