/**
 * Where the jsdom element tests read their markup from. global-setup.ts
 * regenerates it from the homepage component on every run, so it cannot drift.
 */
export const FIXTURE_PATH = `${process.cwd()}/src/test/home-fixture.html`;
