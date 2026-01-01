# Snapchat Memories Downloader

A Node.js script to download all your Snapchat Memories from the exported HTML file.

## Prerequisites

- Node.js (v14 or higher)
- A Snapchat data export containing `memories_history.html`

## Getting Your Snapchat Data Export

1. Go to [Snapchat Web](https://accounts.snapchat.com/)
2. Log in to your account
3. Navigate to **Your Profile** → **Settings** (gear icon)
4. Scroll down to **My Data** and click on it
5. Log in again if prompted
6. Click **Request My Data** or **Submit Request**
   - Make sure **Memories** is checked in the export options
7. Wait for the email notification (this can take several hours to days)
8. Once you receive the email, go back to the same **My Data** page
9. Download the export file (usually a ZIP file)
10. Extract the ZIP file to a location on your computer

After extraction, you'll find the HTML file at:
```
<extracted-folder>/html/memories_history.html
```

## Installation

1. Install dependencies:
```bash
npm install
```

Or if you prefer pnpm:
```bash
pnpm install
```

## Usage

Run the script with the path to your `memories_history.html` file and an output directory:

### macOS / Linux

```bash
node download-snapchat-memories.js --html "/path/to/mydata~123456789/html/memories_history.html" --output "./Memories"
```

### Windows

```cmd
node download-snapchat-memories.js --html "C:\Users\YourName\Downloads\mydata~123456789\html\memories_history.html" --output "C:\Users\YourName\Downloads\Memories"
```

### Short Flags

You can also use short flags:

```bash
node download-snapchat-memories.js -h "/path/to/memories_history.html" -o "./Memories"
```

### Help

View help information:

```bash
node download-snapchat-memories.js --help
```

## Examples by Operating System

### macOS

If your export is in Downloads:
```bash
node download-snapchat-memories.js --html ~/Downloads/mydata~123456789/html/memories_history.html --output ~/Downloads/SnapchatMemories
```

### Windows

If your export is in Downloads:
```cmd
node download-snapchat-memories.js --html "C:\Users\%USERNAME%\Downloads\mydata~123456789\html\memories_history.html" --output "C:\Users\%USERNAME%\Downloads\SnapchatMemories"
```

### Linux

If your export is in Downloads:
```bash
node download-snapchat-memories.js --html ~/Downloads/mydata~123456789/html/memories_history.html --output ~/Downloads/SnapchatMemories
```

## What the Script Does

1. Parses the `memories_history.html` file to extract all memory entries
2. Downloads each image and video to the output directory
3. Saves metadata (date, location, type, URLs) to `metadata.json`
4. Tracks failures in `failures.json`
5. Automatically skips files that have already been downloaded
6. Saves progress every 50 items (you can safely interrupt with Ctrl+C)

## Output Files

The script creates the following in your output directory:

- **Media files**: `YYYY-MM-DD_HH-MM-SS.jpg` or `.mp4` files
- **metadata.json**: Contains information about each downloaded file (date, location, original URL, etc.)
- **failures.json**: List of files that failed to download with error details

## Features

- ✅ Resumes interrupted downloads (skips already-downloaded files)
- ✅ Saves progress automatically
- ✅ Tracks failures separately
- ✅ Preserves original timestamps in filenames
- ✅ Includes location data (latitude/longitude) in metadata
- ✅ Rate-limited to avoid overwhelming Snapchat servers

## Notes

- The script adds a 500ms delay between downloads to be respectful to Snapchat's servers
- If interrupted, you can safely restart the script and it will continue from where it left off
- Failed downloads are tracked separately and can be retried manually if needed
- The script preserves the original UTC timestamps from your Snapchat data

## Troubleshooting

**Error: HTML file not found**
- Make sure the path to `memories_history.html` is correct
- On Windows, use forward slashes `/` or double backslashes `\\` in paths
- Use quotes around paths that contain spaces

**Error: Cannot create output directory**
- Make sure you have write permissions to the parent directory
- Try creating the output directory manually first

**Many failed downloads**
- Some URLs may expire or become invalid over time
- Check `failures.json` for detailed error information
- You can try running the script again later, though expired URLs will still fail
