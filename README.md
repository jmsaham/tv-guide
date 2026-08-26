# 📺 TV Guide - Interactive IPTV Programme Schedule

A polished, searchable TV guide web app for browsing IPTV channels and programmes. Features a classic channel × time grid interface with a dark living-room aesthetic, perfect for finding what's on TV.

## Features

- **Classic Grid Layout**: Channel × time grid with 30-minute slots, sticky headers, and a live "now" line
- **Instant Search**: Typeahead search across programme titles and channel names (press `/` to focus)
- **Smart Filters**: All, On Now, Prime Time (8-11pm PT), Sports, News, Movies, and Favorites
- **Programme Details**: Click any programme to view full details
- **Favorites**: Save your favorite channels to localStorage
- **Live Clock**: Real-time Pacific Time (PT) display
- **Mobile Friendly**: Responsive design that works on phones and tablets
- **Fast Performance**: Loads a slim 3MB grid first, lazy-loads full dataset for search

## Quick Start

### Initial Setup

```bash
# Install dependencies
npm install

# Generate EPG data (required on first run)
python3 scripts/ingest_epg.py

# Start development server
npm run dev
```

The app will be available at `http://localhost:4827`

**Note**: The `full.json` file (121MB) is not included in the repository due to GitHub's 100MB file size limit. You must run the ingest script to generate it. The `grid.json` file (3.1MB) is included for quick testing.

### Production Build

```bash
npm run build
npm run preview
```

## Data Refresh

The EPG data is generated from an IPTV XMLTV source. To refresh the data:

```bash
python3 scripts/ingest_epg.py
```

This downloads the latest EPG (~148MB XML), parses it, and generates:
- `public/data/grid.json` (~3MB) - Curated ~1000 quality channels for the main grid
- `public/data/full.json` (~121MB) - All channels with valid data for search

### Automated Daily Refresh

Set up a cron job to refresh daily at 2am:

```bash
0 2 * * * cd /path/to/tv-guide && python3 scripts/ingest_epg.py
```

## Data Processing

The ingest script:
- Stream-parses XMLTV for memory efficiency
- Converts times from +0100 (UK) to Unix timestamps (UTC)
- Displays everything in America/Los_Angeles (PT) timezone
- Truncates descriptions to ~250 characters
- Filters out empty channels, clones, backup feeds, and event-only channels
- Prioritizes major US networks, news, sports, and premium channels for the default grid

## Architecture

- **Frontend**: Vanilla TypeScript with Vite for optimal performance
- **Styling**: Custom CSS with dark theme optimized for TV viewing
- **Data Format**: Compact JSON with Unix timestamps
- **Storage**: localStorage for favorites only; no backend required

## Keyboard Shortcuts

- `/` - Focus search
- `Esc` - Close search panel, detail panel, or clear search

## Browser Support

Modern browsers with ES2020+ support:
- Chrome/Edge 88+
- Firefox 84+
- Safari 14+

## Security

**Important**: The EPG source URL and credentials are hardcoded in `scripts/ingest_epg.py` for convenience. They are only used server-side during the ingest process and are never exposed to the client or included in the built assets. 

If you plan to make this repository public, you should:
1. Move credentials to environment variables
2. Rotate the credentials with your IPTV provider
3. Add `scripts/ingest_epg.py` to `.gitignore` if it contains sensitive data

## License

MIT
