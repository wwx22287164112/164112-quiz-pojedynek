// Minimal typings for the parts of better-sqlite3 the test helpers use
// (the package ships no types and @types/better-sqlite3 is not installed).
declare module "better-sqlite3" {
  type RunResult = { lastInsertRowid: number | bigint; changes: number };
  type Statement = {
    run(...params: unknown[]): RunResult;
    all(...params: unknown[]): unknown[];
  };
  export default class Database {
    constructor(filename: string);
    prepare(sql: string): Statement;
    close(): void;
  }
}
