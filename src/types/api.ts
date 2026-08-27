export type Teacher = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  position?: string | null;
  university?: string | null;
  created_at: string;
};

export type Student = {
  id: number;
  teacher_id: number;
  full_name: string;
  university?: string | null;
  direction?: string | null;
  stage?: string | null;
  group_name?: string | null;
  experiment_group?: "experimental" | "control" | null;
  cohort_year?: number | null;
  login: string;
  is_active: boolean;
  created_at: string;
};

export type LoginTeacherResponse = {
  access_token: string;
  token_type: string;
  teacher: Teacher;
};

export type LoginStudentResponse = {
  access_token: string;
  token_type: string;
  student: Student;
};

export type UserRole = "teacher" | "student";

export type TaskMode = "etalon" | "optional";

export type TaskRead = {
  id: number;
  teacher_id: number;
  title: string;
  description?: string | null;
  topic?: string | null;
  week_number?: number | null;
  assessment_stage?: "pretest" | "intermediate" | "posttest" | null;
  academic_period?: string | null;
  mode: TaskMode;
  reference_file_path?: string | null;
  reference_file_url?: string | null;
  instruction_file_path?: string | null;
  instruction_file_url?: string | null;
  deadline?: string | null;
  is_active: boolean;
  created_at: string;
  assigned_student_ids: number[];
};

export type SubmissionStatus = "pending" | "evaluated" | "failed";
export type EvaluationStatus = "queued" | "evaluating" | "evaluated" | "failed";

export type ResultRead = {
  id: number;
  task_id: number;
  task_title?: string | null;
  student_id: number;
  student_full_name?: string | null;
  attempt_number: number;
  mode: TaskMode;
  uploaded_file_path: string;
  uploaded_file_url?: string | null;
  uploaded_preview_url?: string | null;
  total_score?: number | null;
  ai_json_result?: Record<string, unknown> | null;
  overlay_path?: string | null;
  overlay_url?: string | null;
  table_json?: Array<Record<string, unknown>> | null;
  status: SubmissionStatus;
  evaluation_status?: EvaluationStatus | null;
  evaluation_progress_percent?: number;
  evaluation_attempts?: number;
  created_at: string;
};


export type ExperimentGroup = "experimental" | "control";

export type AssessmentStage =
  | "pretest"
  | "intermediate"
  | "posttest";

export type AnalyticsSummary = {
  student_count: number;
  evaluated_student_count: number;
  evaluated_submission_count: number;

  initial_average: number | null;
  final_average: number | null;
  growth: number | null;

  second_attempt_growth: number | null;
  success_rate: number | null;
};

export type AnalyticsProgress = {
  labels: string[];
  values: Array<number | null>;
};

export type AnalyticsGroupComparisonItem = {
  label: string;
  before: number | null;
  after: number | null;
  count: number;
};

export type AnalyticsDistributionItem = {
  key: "high" | "good" | "satisfactory" | "low";
  label: string;
  value: number;
};

export type AnalyticsModeComparisonItem = {
  mode: TaskMode;
  label: string;
  average: number | null;
  evaluated_student_count: number;
  evaluated_result_count: number;
};

export type AnalyticsCriteria = {
  labels: string[];
  values: Array<number | null>;
};

export type AnalyticsDescriptiveStats = {
  count: number;
  mean: number | null;
  median: number | null;
  standard_deviation: number | null;
  minimum: number | null;
  maximum: number | null;
};

export type AnalyticsPrePostStatistics = {
  paired_count: number;
  pretest: AnalyticsDescriptiveStats;
  posttest: AnalyticsDescriptiveStats;
  difference: AnalyticsDescriptiveStats;
  mean_difference: number | null;
  percent_growth: number | null;
  cohen_dz: number | null;
  confidence_interval_95_low: number | null;
  confidence_interval_95_high: number | null;
  t_value: number | null;
  degrees_of_freedom: number | null;
  p_value: number | null;
  p_value_note: string;
  interpretation?: string | null;
};

export type AnalyticsExperimentGroupStats = {
  group: ExperimentGroup;
  label: string;
  student_count: number;
  paired_count: number;
  pretest: AnalyticsDescriptiveStats;
  posttest: AnalyticsDescriptiveStats;
  mean_growth: number | null;
  percent_growth: number | null;
};

export type AnalyticsBetweenGroupStatistics = {
  experimental_count: number;
  control_count: number;
  experimental_growth: number | null;
  control_growth: number | null;
  growth_difference: number | null;
  cohen_d: number | null;
  t_value: number | null;
  degrees_of_freedom: number | null;
  p_value: number | null;
  p_value_note: string;
  interpretation?: string | null;
};

export type AnalyticsRubricProfile = {
  mode: TaskMode;
  label: string;
  labels: string[];
  values: Array<number | null>;
};

export type AnalyticsExportRow = {
  student_id: number;
  name: string;
  group_name?: string | null;
  experiment_group?: ExperimentGroup | null;
  pretest: number | null;
  week_1: number | null;
  week_2: number | null;
  week_3: number | null;
  week_4: number | null;
  posttest: number | null;
  average: number | null;
  growth: number | null;
  success: boolean | null;
};

export type AnalyticsHeatmapRow = {
  student_id: number;
  name: string;
  group_name?: string | null;
  values: Array<number | null>;
};

export type AnalyticsStudentOption = {
  id: number;
  full_name: string;
  group_name?: string | null;
  experiment_group?: ExperimentGroup | null;
};

export type AnalyticsFilterOptions = {
  groups: string[];
  students: AnalyticsStudentOption[];
  experiment_groups: ExperimentGroup[];
  modes: TaskMode[];
  topics: string[];
  week_numbers: number[];
  assessment_stages: AssessmentStage[];
  academic_periods: string[];
};

export type TeacherAnalyticsRead = {
  summary: AnalyticsSummary;
  progress: AnalyticsProgress;
  group_comparison: AnalyticsGroupComparisonItem[];
  distribution: AnalyticsDistributionItem[];
  mode_comparison: AnalyticsModeComparisonItem[];
  criteria: AnalyticsCriteria;
  heatmap: AnalyticsHeatmapRow[];
  descriptive_statistics: AnalyticsDescriptiveStats;
  pre_post_statistics: AnalyticsPrePostStatistics;
  group_statistics: AnalyticsExperimentGroupStats[];
  between_group_statistics: AnalyticsBetweenGroupStatistics;
  rubric_profiles: AnalyticsRubricProfile[];
  export_rows: AnalyticsExportRow[];
  filters: AnalyticsFilterOptions;
};

export type TeacherAnalyticsParams = {
  group_name?: string;
  student_id?: number;
  experiment_group?: ExperimentGroup;
  mode?: TaskMode;
  topic?: string;
  week_number?: number;
  assessment_stage?: AssessmentStage;
  academic_period?: string;
};
