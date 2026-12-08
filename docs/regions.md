# Region data

`data/regions/<state>.json` is the single source of truth for places. The API
reads it; the mobile app bundles a copy (`npm run sync:data`) so the district
picker works offline.

```jsonc
{
  "id": "karnataka", "name": "Karnataka", "nameKn": "ಕರ್ನಾಟಕ",
  "aliases": { "en": ["Karnataka"], "kn": ["ಕರ್ನಾಟಕ"] },
  "divisions": [{ "id": "belagavi", "name": "Belagavi Division", "nameKn": "ಬೆಳಗಾವಿ ವಿಭಾಗ" }],
  "districts": [{
    "id": "belagavi", "name": "Belagavi", "nameKn": "ಬೆಳಗಾವಿ", "division": "belagavi",
    "headquarters": { "name": "Belagavi", "nameKn": "ಬೆಳಗಾವಿ" },
    "aliases": { "en": ["Belagavi", "Belgaum"], "kn": ["ಬೆಳಗಾವಿ"] },
    "towns": [{ "name": "Gokak", "nameKn": "ಗೋಕಾಕ" }, { "name": "Athani", "nameKn": "ಅಥಣಿ", "ambiguous": true }],
    "ambiguous": false
  }]
}
```

## Matching rules (see `apps/api/src/news/regions.js`)

- Latin terms match on word boundaries (case-insensitive); Kannada terms
  match as substrings (case suffixes like *ಬೆಳಗಾವಿಯಲ್ಲಿ*).
- Mark a town or district `ambiguous: true` if the name is also a common
  word/person/other place (e.g. *Hassan*, *Belur*). Ambiguous terms only count
  when the text also mentions Karnataka or a non-ambiguous term of the same
  district.
- The **longest match wins** across districts ("Bengaluru Rural" is not also
  "Bengaluru Urban"). A district headquarters name is only used if no other
  district claims that word.
- Include former names and aliases such as *Ramanagara*, *Belgaum*, and
  *Mysore* when appropriate.

## Adding or correcting data

Edit the JSON, run `npm run sync:data`, then run `npm run check:data`. Add a
test case in `apps/api/test/units.test.js` if you fixed a mismatch, and
include an official source if possible. Update `lastReviewed` when you verify
a file. Karnataka data currently contains 31 districts in 4 revenue
divisions; town lists are maintained in good faith and may be incomplete.

## Adding another state

Add a file in `data/regions/` following the same schema. The API currently
loads `karnataka.json` (`REGIONS_PATH` can select another file); loading
multiple regions is not currently supported.
