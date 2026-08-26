export interface Channel {
  id: string;
  name: string;
  icon: string;
  progCount?: number;
  priority?: boolean;
}

export interface Programme {
  channel: string;
  start: number;
  stop: number;
  title: string;
  desc: string;
}

export interface EPGData {
  channels: Channel[];
  programmes: Programme[];
  generated: number;
}

export type FilterType = 'all' | 'now' | 'primetime' | 'sports' | 'news' | 'movies' | 'favorites';
