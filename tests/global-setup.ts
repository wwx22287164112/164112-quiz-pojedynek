// Runs once before all tests: fresh test.db with the seed (PLAN section 10).
import { resetTestDatabase } from "./reset-db";

export default function globalSetup() {
  resetTestDatabase();
}
