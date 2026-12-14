module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  roots: ['<rootDir>/test', '<rootDir>/src/attendance'],
  testEnvironment: 'node',
  testRegex: 'test/unit/.*\\.spec\\.ts$',
  modulePathIgnorePatterns: [
    '<rootDir>/dist',
    '<rootDir>/public',
    '<rootDir>/data',
    '<rootDir>/frontend',
    '<rootDir>/frontend-request',
    '<rootDir>/packages',
    '<rootDir>/uploads',
  ],
  testPathIgnorePatterns: [
    '/node_modules/',
    '<rootDir>/dist/',
    '<rootDir>/frontend/',
    '<rootDir>/frontend-request/',
  ],
  watchPathIgnorePatterns: [
    '<rootDir>/dist',
    '<rootDir>/public',
    '<rootDir>/data',
    '<rootDir>/frontend',
    '<rootDir>/frontend-request',
  ],
  transform: {
    '^.+\\.(t|j)s$': [
      'ts-jest',
      {
        tsconfig: '<rootDir>/tsconfig.spec.json',
        diagnostics: false,
      },
    ],
  },
};
