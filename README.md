# Blitz Domain → Company LinkedIn URL Finder

A Node.js script that enriches company domains with their LinkedIn profile URLs using the [Blitz API](https://blitz-api.ai).

## Features

- 🔍 Convert company domains to LinkedIn URLs
- 📊 Process single domains or bulk CSV/TXT files
- ⚡ Concurrent API requests (configurable)
- 🔄 Automatic retry with exponential backoff
- 📝 Detailed CSV output with error tracking
- 🎨 Pretty console output with progress tracking

## Prerequisites

- Node.js 18 or higher
- A Blitz API key (get one at [blitz-api.ai](https://blitz-api.ai))

## Installation

1. Clone this repository:
```bash
git clone <repository-url>
cd "Domain to Linkedin URL"
```

2. Install dependencies (none required - uses native Node.js modules only!)

3. Set up your API key:

**Option 1: Environment Variable (Recommended)**
```powershell
# PowerShell
$env:BLITZ_API_KEY="your_api_key_here"
```

```bash
# Bash/Linux/Mac
export BLITZ_API_KEY="your_api_key_here"
```

**Option 2: .env file**
```bash
cp .env.example .env
# Edit .env and add your API key
```

**Option 3: Command-line argument**
```bash
node domain-to-linkedin-url.js --domain "example.com" --apiKey "your_api_key_here"
```

## Usage

### Single Domain

```bash
node domain-to-linkedin-url.js --domain "blitz-agency.com"
```

or with full URL:

```bash
node domain-to-linkedin-url.js --domain "https://www.blitz-agency.com"
```

### Bulk Processing (CSV)

```bash
node domain-to-linkedin-url.js --input "companies.csv" --column "domain"
```

Your CSV should have a header row with a column containing domains:
```csv
domain,company_name
blitz-agency.com,Blitz Agency
example.com,Example Corp
```

### Bulk Processing (TXT)

```bash
node domain-to-linkedin-url.js --input "domains.txt"
```

Your TXT file should have one domain per line:
```
blitz-agency.com
example.com
another-company.com
```

### Advanced Options

```bash
# Custom concurrency (default: 6)
node domain-to-linkedin-url.js --input "companies.csv" --column "domain" --concurrency 10

# Use different CSV column
node domain-to-linkedin-url.js --input "data.csv" --column "website"
```

## Output

Results are saved to:
```
D:\apollo aify leads fixer\apollo aify leads fixer\blitz apis\Domain to Linkedin URL\
```

### Output CSV Format

| Input Domain | Normalized Domain | Found | Company LinkedIn URL | Error Status | Error Message |
|-------------|-------------------|-------|---------------------|--------------|---------------|
| https://www.blitz-agency.com | blitz-agency.com | true | https://linkedin.com/company/blitz-agency | | |
| invalid-domain | invalid-domain | false | | 404 | Not found |

### Output Fields

- **Input Domain**: The original domain you provided
- **Normalized Domain**: Cleaned domain (removes www, protocol, etc.)
- **Found**: `true` if LinkedIn URL was found, `false` otherwise
- **Company LinkedIn URL**: The discovered LinkedIn company page
- **Error Status**: HTTP error code if request failed
- **Error Message**: Error details if request failed

## Configuration

### Concurrency

Control how many parallel API requests are made:

```bash
--concurrency 10  # More aggressive (faster but may hit rate limits)
--concurrency 3   # More conservative
```

Default: `6` (balanced)

### Output Directory

To change the output directory, edit the `OUTPUT_DIR` constant in the script:

```javascript
const OUTPUT_DIR = String.raw`D:\your\custom\path`;
```

## API Response Structure

The script handles the Blitz API response:

```json
{
  "found": true,
  "company_linkedin_url": "https://linkedin.com/company/example"
}
```

## Error Handling

- **429 (Rate Limit)**: Automatic retry with exponential backoff
- **5xx (Server Error)**: Automatic retry up to 5 attempts
- **4xx (Client Error)**: Logged in output, no retry
- **Network Errors**: Caught and logged in output

## Logging

The script outputs structured JSON logs for monitoring:

```json
{
  "ts": "2026-01-14T12:00:00.000Z",
  "level": "info",
  "msg": "processed",
  "workerId": 1,
  "i": 42,
  "total": 100,
  "input_domain": "example.com",
  "normalized_domain": "example.com",
  "ok": true,
  "status": 200,
  "found": true,
  "duration_ms": 523
}
```

## Examples

### Example 1: Single Domain Lookup
```bash
node domain-to-linkedin-url.js --domain "microsoft.com"
```

### Example 2: Process CSV with Custom Column
```bash
node domain-to-linkedin-url.js --input "leads.csv" --column "website" --concurrency 8
```

### Example 3: Process Text File
```bash
node domain-to-linkedin-url.js --input "domains.txt" --concurrency 4
```

## Troubleshooting

### "Missing API key" Error
Make sure you've set the `BLITZ_API_KEY` environment variable or passed `--apiKey`.

### "CSV missing column" Error
Check that your CSV has a header row and the column name matches what you specified with `--column`.

### Rate Limiting
If you're hitting rate limits, reduce `--concurrency` or add delays between batches.

### Invalid Domains Skipped
The script automatically filters out invalid-looking domains. Check the console output for skipped entries.

## Contributing

Feel free to open issues or submit pull requests!

## License

MIT

## Support

For API issues, contact [Blitz API Support](https://blitz-api.ai)

For script issues, open a GitHub issue.
