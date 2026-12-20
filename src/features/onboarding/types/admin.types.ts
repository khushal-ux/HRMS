
export interface AdminEmployee {
  id: string;
  name: string;
  department: string;
  date_of_joining: string;
  days_since_joining: number;
  completion_pct: number;
  incomplete_sections: string[];
}
