import './style.css';
import type { Channel, Programme, EPGData, FilterType } from './types';

class TVGuide {
  private data: EPGData | null = null;
  private gridData: EPGData | null = null;
  private currentFilter: FilterType = 'all';
  private favorites: Set<string> = new Set();
  private selectedProgramme: Programme | null = null;
  private searchQuery: string = '';
  private nowLineInterval: number | null = null;
  private clockInterval: number | null = null;

  constructor() {
    this.loadFavorites();
    this.initUI();
    this.loadData();
    this.setupKeyboardShortcuts();
  }

  private loadFavorites() {
    const stored = localStorage.getItem('tv-guide-favorites');
    if (stored) {
      this.favorites = new Set(JSON.parse(stored));
    }
  }

  private saveFavorites() {
    localStorage.setItem('tv-guide-favorites', JSON.stringify([...this.favorites]));
  }

  private initUI() {
    const app = document.querySelector<HTMLDivElement>('#app')!;
    
    app.innerHTML = `
      <div class="loading">
        <div class="spinner"></div>
        <div class="loading-text">Loading TV Guide...</div>
      </div>

      <div class="header">
        <div class="header-left">
          <div class="logo">📺 TV Guide</div>
          <div class="clock" id="clock">--:-- PM PT</div>
        </div>
        <div class="search-box">
          <input 
            type="text" 
            class="search-input" 
            id="search" 
            placeholder="Search programmes & channels..."
          />
          <span class="search-hint">/</span>
        </div>
      </div>

      <div class="filters" id="filters">
        <button class="filter-btn active" data-filter="all">All</button>
        <button class="filter-btn" data-filter="now">On Now</button>
        <button class="filter-btn" data-filter="primetime">Prime Time (8-11pm PT)</button>
        <button class="filter-btn" data-filter="sports">Sports</button>
        <button class="filter-btn" data-filter="news">News</button>
        <button class="filter-btn" data-filter="movies">Movies</button>
        <button class="filter-btn" data-filter="favorites">⭐ Favorites</button>
      </div>

      <div class="grid-container">
        <div class="grid" id="grid"></div>
      </div>

      <div class="detail-panel" id="detail-panel">
        <button class="detail-close" id="detail-close">×</button>
        <div id="detail-content"></div>
      </div>

      <div class="search-panel" id="search-panel">
        <div class="search-results" id="search-results"></div>
      </div>
    `;

    this.setupEventListeners();
    this.startClock();
  }

  private setupEventListeners() {
    const filters = document.getElementById('filters');
    filters?.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.classList.contains('filter-btn')) {
        const filter = target.dataset.filter as FilterType;
        this.setFilter(filter);
      }
    });

    const search = document.getElementById('search') as HTMLInputElement;
    search?.addEventListener('input', () => {
      this.handleSearch(search.value);
    });

    search?.addEventListener('focus', () => {
      if (this.searchQuery) {
        this.showSearchPanel();
      }
    });

    const detailClose = document.getElementById('detail-close');
    detailClose?.addEventListener('click', () => {
      this.hideDetailPanel();
    });

    document.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.search-box') && !target.closest('.search-panel')) {
        this.hideSearchPanel();
      }
    });
  }

  private setupKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        const search = document.getElementById('search') as HTMLInputElement;
        search?.focus();
      }
      
      if (e.key === 'Escape') {
        this.hideSearchPanel();
        this.hideDetailPanel();
        const search = document.getElementById('search') as HTMLInputElement;
        if (search && document.activeElement === search) {
          search.value = '';
          this.searchQuery = '';
          search.blur();
        }
      }
    });
  }

  private startClock() {
    const updateClock = () => {
      const now = new Date();
      const pt = now.toLocaleString('en-US', {
        timeZone: 'America/Los_Angeles',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      });
      const clock = document.getElementById('clock');
      if (clock) {
        clock.textContent = `${pt} PT`;
      }
    };
    
    updateClock();
    this.clockInterval = window.setInterval(updateClock, 1000);
  }

  private async loadData() {
    try {
      const response = await fetch('/data/grid.json');
      if (!response.ok) {
        throw new Error('Failed to load grid data');
      }
      this.gridData = await response.json();
      this.data = this.gridData;
      
      this.hideLoading();
      this.renderGrid();
      this.startNowLineUpdate();
    } catch (error) {
      console.error('Error loading data:', error);
      this.showError('Failed to load TV guide data. Please try again later.');
    }
  }

  private async loadFullData() {
    if (this.data !== this.gridData) return;
    
    try {
      const response = await fetch('/data/full.json');
      if (response.ok) {
        this.data = await response.json();
      }
    } catch (error) {
      console.error('Error loading full data:', error);
    }
  }

  private hideLoading() {
    const loading = document.querySelector('.loading');
    loading?.setAttribute('hidden', '');
  }

  private showError(message: string) {
    const loading = document.querySelector('.loading');
    if (loading) {
      loading.innerHTML = `
        <div style="text-align: center;">
          <div style="font-size: 48px; margin-bottom: 20px;">⚠️</div>
          <div class="loading-text">${message}</div>
        </div>
      `;
    }
  }

  private setFilter(filter: FilterType) {
    this.currentFilter = filter;
    
    const buttons = document.querySelectorAll('.filter-btn');
    buttons.forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-filter') === filter);
    });
    
    this.renderGrid();
  }

  private getFilteredChannels(): Channel[] {
    if (!this.gridData) return [];
    
    const channels = this.gridData.channels;
    const now = Date.now();
    
    switch (this.currentFilter) {
      case 'favorites':
        return channels.filter(c => this.favorites.has(c.id));
      
      case 'now':
        const currentChannels = new Set<string>();
        this.gridData.programmes.forEach(p => {
          if (p.start <= now && p.stop > now) {
            currentChannels.add(p.channel);
          }
        });
        return channels.filter(c => currentChannels.has(c.id));
      
      case 'primetime':
        const ptNow = new Date().toLocaleString('en-US', {
          timeZone: 'America/Los_Angeles',
          hour: '2-digit',
          hour12: false
        });
        const hour = parseInt(ptNow);
        
        if (hour >= 20 && hour < 23) {
          return this.getFilteredChannels();
        } else {
          const primeChannels = new Set<string>();
          const primeStart = new Date();
          primeStart.setHours(20, 0, 0, 0);
          const primeEnd = new Date();
          primeEnd.setHours(23, 0, 0, 0);
          
          this.gridData.programmes.forEach(p => {
            if (p.start >= primeStart.getTime() && p.start < primeEnd.getTime()) {
              primeChannels.add(p.channel);
            }
          });
          return channels.filter(c => primeChannels.has(c.id));
        }
      
      case 'sports':
        return channels.filter(c => 
          /sport|espn|fs1|nfl|nba|mlb|nhl|golf|tennis|soccer/i.test(c.name)
        );
      
      case 'news':
        return channels.filter(c => 
          /news|cnn|msnbc|fox news|cnbc|bbc/i.test(c.name)
        );
      
      case 'movies':
        return channels.filter(c => 
          /hbo|showtime|starz|cinemax|movie|film|amc|tmc|tcm/i.test(c.name)
        );
      
      default:
        return channels;
    }
  }

  private renderGrid() {
    if (!this.gridData) return;
    
    const grid = document.getElementById('grid');
    if (!grid) return;
    
    const channels = this.getFilteredChannels();
    if (channels.length === 0) {
      grid.innerHTML = '<div style="grid-column: 1/-1; padding: 40px; text-align: center; color: var(--text-dim);">No channels match this filter</div>';
      return;
    }
    
    const now = Date.now();
    const slotDuration = 30 * 60 * 1000;
    const startTime = Math.floor(now / slotDuration) * slotDuration - 3 * 60 * 60 * 1000;
    const slots = 48;
    
    let html = '<div class="time-header channel-col">Channels</div>';
    
    for (let i = 0; i < slots; i++) {
      const time = startTime + i * slotDuration;
      const date = new Date(time);
      const ptTime = date.toLocaleString('en-US', {
        timeZone: 'America/Los_Angeles',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      });
      html += `<div class="time-header" style="grid-column: ${i + 2}">${ptTime}</div>`;
    }
    
    channels.forEach((channel, rowIndex) => {
      html += `
        <div class="channel-name" style="grid-row: ${rowIndex + 2}; grid-column: 1">
          ${channel.icon ? `<img src="${channel.icon}" class="channel-icon" alt="${channel.name}" />` : ''}
          <span class="channel-text">${channel.name}</span>
        </div>
      `;
      
      const channelProgs = this.gridData!.programmes.filter(p => 
        p.channel === channel.id &&
        p.stop > startTime &&
        p.start < startTime + slots * slotDuration
      );
      
      channelProgs.forEach(prog => {
        const startCol = Math.floor((prog.start - startTime) / slotDuration) + 2;
        const endCol = Math.ceil((prog.stop - startTime) / slotDuration) + 2;
        const colSpan = Math.max(1, endCol - startCol);
        
        if (startCol >= 2 && startCol <= slots + 1) {
          const isCurrent = prog.start <= now && prog.stop > now;
          const ptStart = new Date(prog.start).toLocaleString('en-US', {
            timeZone: 'America/Los_Angeles',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
          });
          const ptStop = new Date(prog.stop).toLocaleString('en-US', {
            timeZone: 'America/Los_Angeles',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
          });
          
          html += `
            <div 
              class="programme ${isCurrent ? 'current' : ''}" 
              style="grid-row: ${rowIndex + 2}; grid-column: ${startCol} / span ${colSpan}"
              data-programme='${JSON.stringify(prog).replace(/'/g, '&apos;')}'
              data-channel='${JSON.stringify(channel).replace(/'/g, '&apos;')}'
            >
              <div class="programme-title">${prog.title}</div>
              <div class="programme-time">${ptStart} - ${ptStop}</div>
            </div>
          `;
        }
      });
    });
    
    const nowCol = Math.floor((now - startTime) / slotDuration) + 2;
    if (nowCol >= 2 && nowCol <= slots + 1) {
      const pixelOffset = ((now - startTime) % slotDuration) / slotDuration * 200;
      html += `<div class="now-line" style="left: ${(nowCol - 2) * 200 + 160 + pixelOffset}px"></div>`;
    }
    
    grid.innerHTML = html;
    
    grid.querySelectorAll('.programme').forEach(elem => {
      elem.addEventListener('click', () => {
        const progData = elem.getAttribute('data-programme');
        const channelData = elem.getAttribute('data-channel');
        if (progData && channelData) {
          this.showProgrammeDetail(
            JSON.parse(progData),
            JSON.parse(channelData)
          );
        }
      });
    });
  }

  private startNowLineUpdate() {
    this.nowLineInterval = window.setInterval(() => {
      this.renderGrid();
    }, 60000);
  }

  private handleSearch(query: string) {
    this.searchQuery = query.trim();
    
    if (!this.searchQuery) {
      this.hideSearchPanel();
      return;
    }
    
    this.loadFullData();
    this.showSearchPanel();
    this.renderSearchResults();
  }

  private showSearchPanel() {
    const panel = document.getElementById('search-panel');
    panel?.classList.add('open');
  }

  private hideSearchPanel() {
    const panel = document.getElementById('search-panel');
    panel?.classList.remove('open');
  }

  private renderSearchResults() {
    const results = document.getElementById('search-results');
    if (!results || !this.data) return;
    
    const query = this.searchQuery.toLowerCase();
    const matches: Array<{ prog: Programme, channel: Channel }> = [];
    
    this.data.programmes.forEach(prog => {
      if (prog.title.toLowerCase().includes(query) || prog.desc.toLowerCase().includes(query)) {
        const channel = this.data!.channels.find(c => c.id === prog.channel);
        if (channel) {
          matches.push({ prog, channel });
        }
      }
    });
    
    const channelMatches = this.data.channels.filter(c =>
      c.name.toLowerCase().includes(query)
    );
    
    if (matches.length === 0 && channelMatches.length === 0) {
      results.innerHTML = '<div class="no-results">No results found</div>';
      return;
    }
    
    let html = '';
    
    if (channelMatches.length > 0) {
      html += '<div style="padding: 16px; font-weight: 600; border-bottom: 1px solid var(--border);">Channels</div>';
      channelMatches.slice(0, 10).forEach(channel => {
        html += `
          <div class="search-result" data-channel='${JSON.stringify(channel).replace(/'/g, '&apos;')}'>
            <div class="search-result-title">${channel.name}</div>
            <div class="search-result-meta">Channel</div>
          </div>
        `;
      });
    }
    
    if (matches.length > 0) {
      html += '<div style="padding: 16px; font-weight: 600; border-bottom: 1px solid var(--border);">Programmes</div>';
      matches.slice(0, 20).forEach(({ prog, channel }) => {
        const ptTime = new Date(prog.start).toLocaleString('en-US', {
          timeZone: 'America/Los_Angeles',
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true
        });
        html += `
          <div class="search-result" 
            data-programme='${JSON.stringify(prog).replace(/'/g, '&apos;')}'
            data-channel='${JSON.stringify(channel).replace(/'/g, '&apos;')}'
          >
            <div class="search-result-title">${prog.title}</div>
            <div class="search-result-meta">${channel.name} • ${ptTime} PT</div>
          </div>
        `;
      });
    }
    
    results.innerHTML = html;
    
    results.querySelectorAll('.search-result').forEach(elem => {
      elem.addEventListener('click', () => {
        const progData = elem.getAttribute('data-programme');
        const channelData = elem.getAttribute('data-channel');
        if (progData && channelData) {
          this.showProgrammeDetail(
            JSON.parse(progData),
            JSON.parse(channelData)
          );
          this.hideSearchPanel();
        }
      });
    });
  }

  private showProgrammeDetail(prog: Programme, channel: Channel) {
    this.selectedProgramme = prog;
    
    const panel = document.getElementById('detail-panel');
    const content = document.getElementById('detail-content');
    
    if (!panel || !content) return;
    
    const ptStart = new Date(prog.start).toLocaleString('en-US', {
      timeZone: 'America/Los_Angeles',
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
    const ptStop = new Date(prog.stop).toLocaleString('en-US', {
      timeZone: 'America/Los_Angeles',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
    
    const isFavorite = this.favorites.has(channel.id);
    
    content.innerHTML = `
      <div class="detail-channel">
        ${channel.icon ? `<img src="${channel.icon}" class="detail-channel-icon" alt="${channel.name}" />` : ''}
        <div class="detail-channel-name">${channel.name}</div>
      </div>
      <div class="detail-title">${prog.title}</div>
      <div class="detail-time">${ptStart} - ${ptStop} PT</div>
      ${prog.desc ? `<div class="detail-desc">${prog.desc}</div>` : ''}
      <div class="detail-actions">
        <button class="btn btn-primary" id="favorite-btn">
          ${isFavorite ? '⭐ Remove from Favorites' : '☆ Add to Favorites'}
        </button>
      </div>
    `;
    
    const favoriteBtn = content.querySelector('#favorite-btn');
    favoriteBtn?.addEventListener('click', () => {
      this.toggleFavorite(channel.id);
      this.showProgrammeDetail(prog, channel);
    });
    
    panel.classList.add('open');
  }

  private hideDetailPanel() {
    const panel = document.getElementById('detail-panel');
    panel?.classList.remove('open');
    this.selectedProgramme = null;
  }

  private toggleFavorite(channelId: string) {
    if (this.favorites.has(channelId)) {
      this.favorites.delete(channelId);
    } else {
      this.favorites.add(channelId);
    }
    this.saveFavorites();
    
    if (this.currentFilter === 'favorites') {
      this.renderGrid();
    }
  }

  public destroy() {
    if (this.nowLineInterval) {
      clearInterval(this.nowLineInterval);
    }
    if (this.clockInterval) {
      clearInterval(this.clockInterval);
    }
  }
}

new TVGuide();
