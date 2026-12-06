import pathlib
import sqlite3
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
SCHEMA_SOURCE = (ROOT / "src/database/initializeDatabase.ts").read_text(encoding="utf-8")
POLICY_SOURCE = (ROOT / "src/database/activityLogPolicy.ts").read_text(encoding="utf-8")


class ActivityLogTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tick = chr(96)
        cls.schema_sql = SCHEMA_SOURCE.split("activity_log: " + tick, 1)[1].split(tick, 1)[0]
        cls.retention_sql = POLICY_SOURCE.split("ACTIVITY_LOG_RETENTION_SQL = " + tick, 1)[1].split(tick, 1)[0].strip()
        cls.limit = int(POLICY_SOURCE.split("ACTIVITY_LOG_RETENTION_LIMIT =", 1)[1].split(";", 1)[0].strip())

    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute(self.schema_sql)

    def tearDown(self):
        self.db.close()

    def test_subtitle_is_persisted(self):
        self.db.execute(
            "INSERT INTO activity_log (type, title, subtitle, timestamp) VALUES (?, ?, ?, ?)",
            ("expense", "Logged expense", "₱205", "2026-12-06T08:00:00Z"),
        )
        self.assertEqual(self.db.execute("SELECT subtitle FROM activity_log").fetchone()[0], "₱205")

    def test_retention_keeps_latest_500(self):
        self.assertEqual(self.limit, 500)
        rows = [
            ("task", f"Task {i}", f"2026-12-01T00:{i // 60:02d}:{i % 60:02d}Z")
            for i in range(505)
        ]
        self.db.executemany(
            "INSERT INTO activity_log (type, title, timestamp) VALUES (?, ?, ?)",
            rows,
        )
        self.db.execute(self.retention_sql, (self.limit,))
        ids = self.db.execute("SELECT id FROM activity_log ORDER BY id").fetchall()
        self.assertEqual(len(ids), 500)
        self.assertEqual(ids[0][0], 6)
        self.assertEqual(ids[-1][0], 505)

    def test_legacy_activity_rows_survive_additive_migration(self):
        legacy = sqlite3.connect(":memory:")
        legacy.execute(
            "CREATE TABLE activity_log (id INTEGER PRIMARY KEY, type TEXT NOT NULL, title TEXT NOT NULL, timestamp TEXT NOT NULL, related_id INTEGER, activity_date TEXT, created_at TEXT)"
        )
        legacy.execute(
            "INSERT INTO activity_log (type, title, timestamp) VALUES ('task', 'Legacy task', '2026-12-05T10:00:00Z')"
        )
        legacy.execute("ALTER TABLE activity_log ADD COLUMN subtitle TEXT")
        self.assertEqual(
            legacy.execute("SELECT title, subtitle FROM activity_log").fetchone(),
            ("Legacy task", None),
        )
        legacy.close()
        self.assertIn('table: "activity_log", column: "subtitle"', SCHEMA_SOURCE)
        self.assertIn("const DATABASE_VERSION = 10;", SCHEMA_SOURCE)

    def test_retention_does_not_touch_other_tables(self):
        self.db.execute("CREATE TABLE expenses (id INTEGER PRIMARY KEY, title TEXT)")
        self.db.execute("INSERT INTO expenses (title) VALUES ('Keep')")
        rows = [
            ("task", f"Task {i}", f"2026-12-01T00:{i // 60:02d}:{i % 60:02d}Z")
            for i in range(505)
        ]
        self.db.executemany(
            "INSERT INTO activity_log (type, title, timestamp) VALUES (?, ?, ?)",
            rows,
        )
        self.db.execute(self.retention_sql, (self.limit,))
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM activity_log").fetchone()[0], 500)
        self.assertEqual(self.db.execute("SELECT title FROM expenses").fetchone()[0], "Keep")


if __name__ == "__main__":
    unittest.main()
