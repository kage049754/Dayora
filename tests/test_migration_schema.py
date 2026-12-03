import pathlib
import re
import sqlite3
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
SOURCE = (ROOT / "src/database/initializeDatabase.ts").read_text(encoding="utf-8")


class MonthlyBudgetMigrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        table_match = re.search(r"monthly_budgets:\s*\`(.*?)\`", SOURCE, re.DOTALL)
        index_match = re.search(r"monthly_budgets_index:\s*\`(.*?)\`", SOURCE, re.DOTALL)
        if not table_match or not index_match:
            raise AssertionError("Could not locate the version-7 budget schema in initializeDatabase.ts")
        cls.table_sql = table_match.group(1)
        cls.index_sql = index_match.group(1)

    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute("PRAGMA foreign_keys = ON")
        self.db.execute(self.table_sql)
        self.db.execute(self.index_sql)

    def tearDown(self):
        self.db.close()

    def test_schema_is_version_7_and_migration_is_gated(self):
        self.assertRegex(SOURCE, r"const DATABASE_VERSION = 7;")
        self.assertRegex(SOURCE, r"if \(fromVersion < 7\)[\s\S]*?MIGRATION_SCHEMA\.tables\.monthly_budgets")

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
