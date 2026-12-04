-- Dayora alternating Week A / Week B class timetable
-- Version: 9
ALTER TABLE class_schedule ADD COLUMN week_type TEXT NOT NULL DEFAULT 'every' CHECK (week_type IN ('every', 'A', 'B'));
PRAGMA user_version = 9;
