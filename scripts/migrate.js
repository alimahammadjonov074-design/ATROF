const fs = require("fs");
const path = require("path");
const { saveState, dbFile } = require("../db");

const dataFile = path.join(__dirname, "..", "data.json");
if (!fs.existsSync(dataFile)) {
  console.log(`No data.json to migrate. SQLite database ready at ${dbFile}`);
  process.exit(0);
}

const state = JSON.parse(fs.readFileSync(dataFile, "utf8"));
saveState(state);
console.log(`Migrated ${state.users?.length || 0} users and ${state.posts?.length || 0} posts to ${dbFile}`);
