import pathlib
import re
import sqlite3
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
SOURCE = (ROOT / "src/database/initializeDatabase.ts").read_text(encoding="utf-8")


class DatabaseMigrationSchemaTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        table_match = re.search(r"monthly_budgets:\s*\`(.*?)\`", SOURCE, re.DOTALL)
        index_match = re.search(r"monthly_budgets_index:\s*\`(.*?)\`", SOURCE, re.DOTALL)
        task_match = re.search(r"tasks:\s*`(.*?)`", SOURCE, re.DOTALL)
        event_match = re.search(r"schedule_activities:\s*`(.*?)`", SOURCE, re.DOTALL)
        class_match = re.search(r"(?m)^\s*class_schedule:\s*`(.*?)`", SOURCE, re.DOTALL)
        if not table_match or not index_match or not task_match or not event_match or not class_match:
            raise AssertionError("Could not locate the version-7/8 schema tables in initializeDatabase.ts")
        cls.table_sql = table_match.group(1)
        cls.index_sql = index_match.group(1)
        cls.task_sql = task_match.group(1)
        cls.event_sql = event_match.group(1)
        cls.class_sql = class_match.group(1)

    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute("PRAGMA foreign_keys = ON")
        self.db.execute(self.table_sql)
        self.db.execute(self.index_sql)
        self.db.execute(self.task_sql)
        self.db.execute(self.event_sql)
        self.db.execute(self.class_sql)

    def tearDown(self):
        self.db.close()

    def test_schema_is_version_10_and_migrations_are_gated(self):
        self.assertRegex(SOURCE, r"const DATABASE_VERSION = 10;")
        self.assertRegex(SOURCE, r"if \(fromVersion < 7\)[\s\S]*?MIGRATION_SCHEMA\.tables\.monthly_budgets")
        self.assertIn('column: "recurrence_type"', SOURCE)
        self.assertIn('column: "recurrence_start_date"', SOURCE)
        self.assertIn('column: "recurrence_end_date"', SOURCE)
        self.assertIn('column: "week_type"', SOURCE)

    def test_existing_tasks_and_events_default_to_non_recurring(self):
        self.db.execute("INSERT INTO tasks (title) VALUES (?)", ("Old task",))
        self.db.execute("INSERT INTO schedule_activities (title, date) VALUES (?, ?)", ("Old event", "2026-12-04"))
        task = self.db.execute("SELECT recurrence_type, recurrence_start_date, recurrence_end_date FROM tasks").fetchone()
        event = self.db.execute("SELECT recurrence_type, recurrence_end_date FROM schedule_activities").fetchone()
        self.assertEqual(task, ("none", None, None))
        self.assertEqual(event, ("none", None))

    def test_class_schedule_defaults_to_every_week(self):
        self.db.execute("INSERT INTO class_schedule (title, day_of_week, start_time, end_time) VALUES (?, ?, ?, ?)", ("Legacy class", 1, "08:00", "09:00"))
        self.assertEqual(self.db.execute("SELECT week_type FROM class_schedule").fetchone()[0], "every")

    def test_accepts_valid_monthly_budget(self):
        self.db.execute(
            "INSERT INTO monthly_budgets (month, category, amount) VALUES (?, ?, ?)",
            ("2026-12", "Overall", 250000),
        )
        self.assertEqual(self.db.execute("SELECT amount FROM monthly_budgets").fetchone()[0], 250000)

    def test_rejects_invalid_months(self):
        for month in ("2026-13", "2026-00", "abcd-12", "2026-1"):
            with self.subTest(month=month):
                with self.assertRaises(sqlite3.IntegrityError):
                    self.db.execute(
                        "INSERT INTO monthly_budgets (month, category, amount) VALUES (?, ?, ?)",
                        (month, "Overall", 100),
                    )
                self.db.rollback()

    def test_rejects_invalid_category_and_non_positive_amount(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO monthly_budgets (month, category, amount) VALUES (?, ?, ?)",
                ("2026-12", "Misc", 100),
            )
        self.db.rollback()
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO monthly_budgets (month, category, amount) VALUES (?, ?, ?)",
                ("2026-12", "Overall", 0),
            )

    def test_enforces_one_budget_per_month_and_category(self):
        values = ("2026-12", "Overall", 100)
        self.db.execute("INSERT INTO monthly_budgets (month, category, amount) VALUES (?, ?, ?)", values)
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO monthly_budgets (month, category, amount) VALUES (?, ?, ?)", values)

    def test_month_index_exists(self):
        indexes = {row[1] for row in self.db.execute("PRAGMA index_list(monthly_budgets)")}
        self.assertIn("idx_monthly_budgets_month", indexes)


if __name__ == "__main__":
    unittest.main()
