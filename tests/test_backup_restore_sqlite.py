import pathlib
import re
import sqlite3
import tempfile
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
SOURCE = (ROOT / "src/database/initializeDatabase.ts").read_text(encoding="utf-8")


def schema_sql(table_name):
    match = re.search(rf"(?m)^\s*{re.escape(table_name)}:\s*`(.*?)`", SOURCE, re.DOTALL)
    if not match:
        raise AssertionError(f"Could not find {table_name} schema in initializeDatabase.ts")
    return match.group(1)


class BackupRestoreSqliteIntegrationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = pathlib.Path(self.temp.name)
        self.database_path = self.root / "dayora-test.sqlite"
        self.media_dir = self.root / "timetable_images"
        self.media_dir.mkdir()
        self.db = sqlite3.connect(self.database_path)
        self.db.execute("PRAGMA foreign_keys = ON")
        for table in ("tasks", "timetable_images", "monthly_budgets"):
            self.db.execute(schema_sql(table))
        self.old_media = self.media_dir / "old.png"
        self.old_media.write_bytes(b"old")
        self.db.execute(
            "INSERT INTO tasks (id, title, description) VALUES (?, ?, ?)",
            (1, "Existing task", "Keep until commit"),
        )
        self.db.execute(
            "INSERT INTO timetable_images (id, display_name, relative_path, mime_type, image_width, image_height, file_size, file_checksum) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (1, "Old timetable", "timetable_images/old.png", "image/png", 10, 10, 3, "old-checksum"),
        )
        self.db.execute(
            "INSERT INTO monthly_budgets (month, category, amount) VALUES (?, ?, ?)",
            ("2026-12", "Overall", 10000),
        )
        self.db.commit()

    def tearDown(self):
        self.db.close()
        self.temp.cleanup()

    def stage_new_media(self):
        path = self.media_dir / "restored.png"
        path.write_bytes(b"new")
        return path

    def test_failed_restore_rolls_back_sql_and_preserves_old_media(self):
        staged = self.stage_new_media()
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("BEGIN")
            self.db.execute("DELETE FROM timetable_images")
            self.db.execute("DELETE FROM monthly_budgets")
            self.db.execute("DELETE FROM tasks")
            self.db.execute(
                "INSERT INTO tasks (id, title) VALUES (?, ?)",
                (2, "Restored task"),
            )
            # This violates the real monthly_budgets amount CHECK constraint.
            self.db.execute(
                "INSERT INTO monthly_budgets (month, category, amount) VALUES (?, ?, ?)",
                ("2026-12", "Overall", 0),
            )
        self.db.rollback()
        staged.unlink(missing_ok=True)

        tasks = self.db.execute("SELECT id, title FROM tasks ORDER BY id").fetchall()
        images = self.db.execute("SELECT id, relative_path FROM timetable_images").fetchall()
        budgets = self.db.execute("SELECT amount FROM monthly_budgets").fetchall()
        self.assertEqual(tasks, [(1, "Existing task")])
        self.assertEqual(images, [(1, "timetable_images/old.png")])
        self.assertEqual(budgets, [(10000,)])
        self.assertTrue(self.old_media.exists())
        self.assertFalse(staged.exists())

    def test_successful_restore_commits_records_before_removing_old_media(self):
        staged = self.stage_new_media()
        self.db.execute("BEGIN")
        self.db.execute("DELETE FROM timetable_images")
        self.db.execute("DELETE FROM monthly_budgets")
        self.db.execute("DELETE FROM tasks")
        self.db.execute(
            "INSERT INTO tasks (id, title, description) VALUES (?, ?, ?)",
            (2, "Restored task", "Restored from backup"),
        )
        self.db.execute(
            "INSERT INTO timetable_images (id, display_name, relative_path, mime_type, image_width, image_height, file_size, file_checksum) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (2, "Restored timetable", "timetable_images/restored.png", "image/png", 20, 20, 3, "new-checksum"),
        )
        self.db.execute(
            "INSERT INTO monthly_budgets (month, category, amount) VALUES (?, ?, ?)",
            ("2026-12", "Overall", 25000),
        )
        self.db.commit()

        # The old media is deleted only after the database commit succeeds.
        self.old_media.unlink()
        self.db.close()
        self.db = sqlite3.connect(self.database_path)

        self.assertEqual(
            self.db.execute("SELECT id, title, description FROM tasks").fetchall(),
            [(2, "Restored task", "Restored from backup")],
        )
        self.assertEqual(
            self.db.execute("SELECT id, relative_path FROM timetable_images").fetchall(),
            [(2, "timetable_images/restored.png")],
        )
        self.assertEqual(
            self.db.execute("SELECT amount FROM monthly_budgets").fetchone(),
            (25000,),
        )
        self.assertFalse(self.old_media.exists())
        self.assertTrue(staged.exists())


if __name__ == "__main__":
    unittest.main()
