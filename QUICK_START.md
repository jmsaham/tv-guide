# Quick Start Guide

## Get the TV Guide Running in 2 Minutes

### Step 1: Install Dependencies
```bash
npm install
```

### Step 2: Start the App
```bash
npm run dev
```

That's it! The app will open at **http://localhost:4827**

## What You'll See

1. **Main Grid**: Channel × time layout showing what's on TV now
2. **Search Bar**: Press `/` to search any programme or channel
3. **Filter Buttons**: Quick access to Sports, News, Movies, etc.
4. **Live Clock**: Current Pacific Time in the header
5. **Red Line**: Shows exactly where you are in the schedule

## Try These Features

### Search for Something
1. Press `/` (or click the search box)
2. Type "news" or "sports" or any show name
3. Click any result to see details

### View Programme Details
1. Click any programme in the grid
2. See full description and times
3. Click "Add to Favorites" to save the channel

### Filter by Category
Click any filter button:
- **On Now**: See what's currently broadcasting
- **Prime Time**: 8-11pm PT programming
- **Sports**: ESPN, FS1, NFL, etc.
- **News**: CNN, MSNBC, Fox News, etc.
- **Movies**: HBO, Showtime, premium channels
- **Favorites**: Your saved channels

### Keyboard Shortcuts
- `/` - Focus search
- `Esc` - Close panels or clear search

## The Data

The app shows:
- **~1000 channels** in the main grid (curated from 11,600+)
- **~15,000 programmes** in the default view
- **~473,000 total programmes** searchable
- **2 days** of TV schedule coverage

## Update the EPG Data

To refresh with the latest TV listings:

```bash
python3 scripts/ingest_epg.py
```

This downloads fresh data (takes ~15 minutes). The app automatically uses the new data when you reload.

## Production Build

To create an optimized build for deployment:

```bash
npm run build
npm run preview
```

The built files will be in the `dist/` folder.

## Need Help?

- See **README.md** for complete documentation
- See **IMPLEMENTATION.md** for technical details
- See **PROJECT_SUMMARY.md** for statistics and metrics

## That's It!

You now have a fully functional TV guide with:
- ✅ Live data from IPTV EPG
- ✅ Instant search
- ✅ Smart filters
- ✅ Favorites
- ✅ Mobile-friendly design
- ✅ Dark theme optimized for TV viewing

Enjoy exploring! 📺
