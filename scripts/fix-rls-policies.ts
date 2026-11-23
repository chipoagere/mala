// drizzle-kit `push` creates RLS policies with the right name/command but
// silently drops the USING/WITH CHECK predicates (a push-specific bug —
// `drizzle-kit generate` emits them correctly). This drops whatever push
// created and recreates every policy from the correct generated SQL.
import { readFileSync } from "fs";
import { join } from "path";
import { getDb } from "../src/db";
import { sql } from "drizzle-orm";

const DROP_TABLES_POLICIES: Record<string, string[]> = {
  users: ["users_select_all", "users_insert_signup", "users_update_own", "users_delete_own"],
  posts: ["posts_select_all", "posts_insert_own", "posts_update_own", "posts_delete_own_or_admin"],
  follows: ["follows_select_all", "follows_insert_own", "follows_update_target", "follows_delete_either_side"],
  likes: ["likes_select_all", "likes_insert_own", "likes_delete_own"],
  comments: ["comments_select_all", "comments_insert_own", "comments_delete_own_or_admin"],
  saves: ["saves_select_own", "saves_insert_own", "saves_delete_own"],
  post_tags: ["post_tags_select_all", "post_tags_insert_post_owner"],
  notifications: ["notifications_select_own", "notifications_insert_as_actor_or_system", "notifications_update_own"],
  blocks: ["blocks_select_all", "blocks_insert_own", "blocks_delete_own"],
  reports: ["reports_select_own_or_admin", "reports_insert_own", "reports_update_admin"],
  place_suggestions: ["place_suggestions_select_own_or_admin", "place_suggestions_insert_own", "place_suggestions_update_admin"],
};

async function main() {
  const db = getDb();

  for (const [table, policies] of Object.entries(DROP_TABLES_POLICIES)) {
    for (const policy of policies) {
      await db.execute(sql.raw(`drop policy if exists "${policy}" on "${table}"`));
    }
    console.log(`dropped existing policies on ${table}`);
  }

  const statementsFile = readFileSync(join(__dirname, "_policy_statements.sql"), "utf-8");
  const statements = statementsFile.split("\n").map((s) => s.trim()).filter(Boolean);
  for (const statement of statements) {
    await db.execute(sql.raw(statement));
  }
  console.log(`recreated ${statements.length} policies with correct predicates`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
