-- Dayora recurring tasks and schedule events
-- Version: 8
ALTER TABLE tasks ADD COLUMN recurrence_type TEXT NOT NULL DEFAULT 'none' CHECK (recurrence_type IN ('none', 'daily', 'weekly', 'monthly'));
ALTER TABLE tasks ADD COLUMN recurrence_start_date TEXT;
ALTER TABLE tasks ADD COLUMN recurrence_end_date TEXT;
ALTER TABLE schedule_activities ADD COLUMN recurrence_type TEXT NOT NULL DEFAULT 'none' CHECK (recurrence_type IN ('none', 'daily', 'weekly', 'monthly'));
ALTER TABLE schedule_activities ADD COLUMN recurrence_end_date TEXT;
PRAGMA user_version = 8;
