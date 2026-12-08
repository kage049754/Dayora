export interface Expense {
  id: number;
  title: string;
  amount: number; // stored as centavos (integer)
  category: 'Food & Drinks' | 'Transport' | 'School & Education' | 'Bills & Utilities' | 'Shopping' | 'Health & Personal Care' | 'Entertainment' | 'Others';
  date: string; // YYYY-MM-DD
  created_at: string;
  updated_at: string;
}

export interface SavingsGoal {
  id: number;
  name: string;
  target_amount: number; // stored as centavos (integer)
  current_amount: number; // stored as centavos (integer), DEFAULT 0
  target_date?: string; // YYYY-MM-DD format
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: number;
  title: string;
  description?: string;
  due_date?: string; // YYYY-MM-DD format
  due_time?: string; // HH:MM format
  priority: "High" | "Medium" | "Low";
  completed: boolean;
  recurrence_type: "none" | "daily" | "weekly" | "monthly";
  recurrence_start_date?: string;
  recurrence_end_date?: string;
  created_at: string;
  updated_at: string;
}

export interface ScheduleActivity {
  id: number;
  title: string;
  start_time?: string;
  end_time?: string;
  description?: string;
  location?: string;
  date: string; // YYYY-MM-DD
  recurrence_type: "none" | "daily" | "weekly" | "monthly";
  recurrence_end_date?: string;
  created_at: string;
  updated_at: string;
}

export interface ClassSchedule {
  id: number;
  title: string;
  day_of_week: number; // Sunday = 0 through Saturday = 6
  start_time: string; // HH:MM
  end_time: string; // HH:MM
  room?: string;
  week_type: "every" | "A" | "B";
  created_at: string;
  updated_at: string;
}

export interface TimetableImage {
  id: number;
  display_name: string;
  relative_path: string;
  mime_type: string;
  image_width: number;
  image_height: number;
  file_size: number;
  file_checksum: string;
  created_at: string;
  updated_at: string;
}

export type TimetableScanStatus = "scanning" | "completed" | "failed" | "cancelled";

export interface TimetableScan {
  id: number;
  source_image_id: number | null;
  status: TimetableScanStatus;
  recognized_text: string | null;
  raw_blocks_json: string | null;
  error_message: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface TimetableScanEntry {
  id: number;
  scan_id: number;
  subject_title: string | null;
  day_of_week: number | null;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  original_text: string;
  confidence: number | null;
  bounding_box: string | null;
  needs_review: boolean;
  user_edited: boolean;
  created_at: string;
}

export interface ApplicationPreference {
  key: "theme_mode" | "theme_color" | "font_family" | "profile_name" | "notifications_enabled" | "rotation_anchor_date" | "app_version" | "activity_log_retention_limit";
  value: string;
  updated_at: string;
}

export interface ActivityLog {
  id: number;
  type: "expense" | "savings" | "task" | "schedule";
  title: string;
  subtitle?: string | null;
  timestamp: string; // ISO format
  related_id?: number;
  activity_date?: string; // YYYY-MM-DD format
  created_at: string;
}
