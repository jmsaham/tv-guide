#!/usr/bin/env python3
"""
XMLTV EPG ingest script for TV Guide

Downloads and parses IPTV XMLTV EPG data, converts to compact JSON format.
Produces two files:
- grid.json: ~100-150 curated US channels for default grid
- full.json: All channels with valid data for search
"""

import xml.etree.ElementTree as ET
import json
import sys
import urllib.request
from datetime import datetime, timezone
import re

EPG_URL = "https://863.silksurfer.com/xmltv.php?username=sveAanqQWD&password=yBZHxBkKXe"

# Patterns to exclude from default grid
EXCLUDE_PATTERNS = [
    r'\bLBW\b', r'\bBackup\b', r'\b\+1\b', r'\bWest\b',
    r'4K UHD.*Event Only', r'Event \d+', r'ESPN\+',
    r'^\(FLSP \d+\)', r'^Clubber', r'Stingray',
    r'Music Choice', r'^MC ', r'Classic Project', r'Bonus Project',
    r'VEVO', r'TOP Latino', r'Mexiquense', r'Estrella TV News',
    r'Weather Channel \(Esp\)', r'TV\s*$',  # Team-specific channels ending in TV
]

# Premium/entertainment channels that should prefer West/Pacific feeds
PACIFIC_PREFERRED = [
    'HBO', 'Showtime', 'Starz', 'Cinemax', 'Paramount', 'FX', 'AMC',
    'TNT', 'TBS', 'USA', 'Syfy', 'Bravo', 'E!', 'Freeform', 'Comedy Central'
]

# Priority US channels (network, news, sports, premium)
PRIORITY_CHANNELS = [
    r'^ABC\b', r'^NBC\b', r'^CBS\b', r'^FOX\b', r'^PBS\b',
    r'^CNN\b', r'^MSNBC\b', r'^Fox News\b', r'^BBC', r'^CNBC\b',
    r'^ESPN\b', r'^FS1\b', r'^TNT\b', r'^TBS\b', r'^NFL',
    r'^HBO\b', r'^Showtime\b', r'^Starz\b', r'^Paramount',
    r'^Discovery\b', r'^History\b', r'^National Geographic\b',
    r'^Food Network\b', r'^HGTV\b', r'^TLC\b', r'^Animal Planet\b',
    r'^Nickelodeon\b', r'^Disney\b', r'^Cartoon Network\b',
    r'^MTV\b', r'^VH1\b', r'^Comedy Central\b', r'^FX\b', r'^AMC\b',
    r'^USA\b', r'^Syfy\b', r'^Bravo\b', r'^E!\b', r'^Lifetime\b',
]


def parse_xmltv_time(timestr):
    """Parse XMLTV time format (YYYYMMDDHHMMSS +0100) to Unix timestamp in ms UTC"""
    if not timestr:
        return None
    
    # Extract datetime and timezone
    dt_part = timestr[:14]
    tz_part = timestr[15:20] if len(timestr) > 15 else '+0000'
    
    # Parse datetime
    dt = datetime.strptime(dt_part, '%Y%m%d%H%M%S')
    
    # Apply timezone offset
    tz_sign = 1 if tz_part[0] == '+' else -1
    tz_hours = int(tz_part[1:3])
    tz_mins = int(tz_part[3:5])
    tz_offset_seconds = tz_sign * (tz_hours * 3600 + tz_mins * 60)
    
    # Convert to UTC timestamp (in milliseconds)
    utc_timestamp = int(dt.replace(tzinfo=timezone.utc).timestamp() - tz_offset_seconds) * 1000
    
    return utc_timestamp


def truncate_text(text, max_length=200):
    """Truncate text to max_length characters"""
    if not text or len(text) <= max_length:
        return text
    return text[:max_length].rsplit(' ', 1)[0] + '...'


def should_exclude(channel_name):
    """Check if channel should be excluded from default grid"""
    if not channel_name:
        return True
    
    for pattern in EXCLUDE_PATTERNS:
        if re.search(pattern, channel_name, re.IGNORECASE):
            return True
    
    return False


def is_priority_channel(channel_name):
    """Check if channel matches priority patterns"""
    for pattern in PRIORITY_CHANNELS:
        if re.search(pattern, channel_name, re.IGNORECASE):
            return True
    return False


def ingest_epg():
    """Download and parse EPG, generate JSON files"""
    print(f"Downloading EPG from {EPG_URL}...")
    
    try:
        response = urllib.request.urlopen(EPG_URL)
    except Exception as e:
        print(f"Error downloading EPG: {e}", file=sys.stderr)
        sys.exit(1)
    
    print("Streaming and parsing XMLTV...")
    
    # Parse XML using iterparse for true streaming
    channels = {}
    programmes = []
    
    try:
        # Use iterparse for streaming parsing
        context = ET.iterparse(response, events=('start', 'end'))
        context = iter(context)
        
        channel_count = 0
        prog_count = 0
        
        for event, elem in context:
            if event == 'end' and elem.tag == 'channel':
                channel_id = elem.get('id', '')
                display_name_elem = elem.find('display-name')
                icon_elem = elem.find('icon')
                
                if display_name_elem is not None:
                    display_name = display_name_elem.text or ''
                    icon_src = icon_elem.get('src', '') if icon_elem is not None else ''
                    
                    # Skip channels with empty IDs or no name
                    if channel_id.strip() and display_name.strip():
                        channels[channel_id] = {
                            'id': channel_id,
                            'name': display_name,
                            'icon': icon_src,
                        }
                        channel_count += 1
                        if channel_count % 1000 == 0:
                            print(f"  Parsed {channel_count} channels...")
                
                elem.clear()
            
            elif event == 'end' and elem.tag == 'programme':
                channel_id = elem.get('channel', '')
                start = elem.get('start', '')
                stop = elem.get('stop', '')
                
                # Skip if channel not in our list
                if channel_id in channels:
                    title_elem = elem.find('title')
                    desc_elem = elem.find('desc')
                    
                    title = title_elem.text if title_elem is not None and title_elem.text else 'No Title'
                    desc = desc_elem.text if desc_elem is not None and desc_elem.text else ''
                    
                    start_ms = parse_xmltv_time(start)
                    stop_ms = parse_xmltv_time(stop)
                    
                    if start_ms is not None and stop_ms is not None:
                        programmes.append({
                            'channel': channel_id,
                            'start': start_ms,
                            'stop': stop_ms,
                            'title': truncate_text(title, 150),
                            'desc': truncate_text(desc, 250),
                        })
                        prog_count += 1
                        if prog_count % 10000 == 0:
                            print(f"  Parsed {prog_count} programmes...")
                
                elem.clear()
        
        print(f"Parsed {len(channels)} channels, {len(programmes)} programmes")
        
        # Sort programmes by start time
        programmes.sort(key=lambda p: p['start'])
        
        # Build channel list with programme count
        channel_list = []
        for channel_id, channel_data in channels.items():
            prog_count = sum(1 for p in programmes if p['channel'] == channel_id)
            if prog_count > 0:
                channel_list.append({
                    **channel_data,
                    'progCount': prog_count,
                })
        
        # Select grid channels (priority + non-excluded)
        grid_channels = []
        for channel in channel_list:
            if should_exclude(channel['name']):
                continue
            
            # Add priority channels first
            if is_priority_channel(channel['name']):
                channel['priority'] = True
                grid_channels.append(channel)
        
        # Add more non-priority channels up to target count
        target_count = 150
        for channel in channel_list:
            if len(grid_channels) >= target_count:
                break
            if not should_exclude(channel['name']) and not is_priority_channel(channel['name']):
                # Prefer channels with more programmes
                if channel['progCount'] >= 10:
                    grid_channels.append(channel)
        
        # Sort grid channels by priority, then alphabetically
        grid_channels.sort(key=lambda c: (not c.get('priority', False), c['name']))
        
        grid_channel_ids = {c['id'] for c in grid_channels}
        grid_programmes = [p for p in programmes if p['channel'] in grid_channel_ids]
        
        print(f"Selected {len(grid_channels)} channels for grid with {len(grid_programmes)} programmes")
        
        # Write grid data
        grid_data = {
            'channels': grid_channels,
            'programmes': grid_programmes,
            'generated': int(datetime.now(timezone.utc).timestamp() * 1000),
        }
        
        with open('public/data/grid.json', 'w') as f:
            json.dump(grid_data, f, separators=(',', ':'))
        
        print(f"Wrote public/data/grid.json ({len(json.dumps(grid_data)) / 1024:.1f} KB)")
        
        # Write full data (all channels)
        full_data = {
            'channels': channel_list,
            'programmes': programmes,
            'generated': int(datetime.now(timezone.utc).timestamp() * 1000),
        }
        
        with open('public/data/full.json', 'w') as f:
            json.dump(full_data, f, separators=(',', ':'))
        
        print(f"Wrote public/data/full.json ({len(json.dumps(full_data)) / 1024 / 1024:.1f} MB)")
        
        print("\nIngest complete!")
        print(f"Grid: {len(grid_channels)} channels, {len(grid_programmes)} programmes")
        print(f"Full: {len(channel_list)} channels, {len(programmes)} programmes")
        
    except ET.ParseError as e:
        print(f"Error parsing XML: {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == '__main__':
    ingest_epg()
