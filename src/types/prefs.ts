export interface NotifyPrefs {
  telegram: boolean;
  push: boolean;
  digest: boolean;
}

export interface Goals {
  analyses: number;
  contacts: number;
  deals: number;
}

export interface UserPrefs {
  notify: NotifyPrefs;
  goals: Goals | null;
}
