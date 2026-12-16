# Publisher Word export

The book export endpoint applies the publisher layout to a copy of the source
DOCX after inserting saved chunk edits. It does not rewrite the uploaded file
or accept pending editorial suggestions.

Set `PublisherExport__Language` to `fa` or `ar` and
`PublisherExport__Trim` to `raqei` or `vaziri` to configure the export
profile for an installation. Without overrides the exporter reads the document
default language and page size; the fallback is Persian, raqei. Publisher export
changes fonts, font sizes and paragraph/page layout even for unedited text; it
is not a formatting-preserving export mode. Existing bold, italic and color
are tested for ordinary body runs, but users should review the result.

Paragraph roles come from Word style names or identifiers. For special
paragraphs, use `QuranVerse`, `Formula`, `Arabic`, `Quote`, `PartNumber`,
`PartTitle`, `ChapterNumber`, `ChapterTitle`, or `References`; Word's
`Heading1` through `Heading3` also work. An explicitly styled chapter number
can start a new section. Generic headings do not create section breaks.

Existing footnote references, media, charts, fields and numbering are retained.
Footnote hanging indentation, identifying book titles within references,
classifying illustrations, and checking their print quality require review.
The publisher fonts must be available in the environment used to open the DOCX
for the specified typography to render.

If the number of text paragraphs no longer matches the original chunk mapping,
or a mapping is invalid or overlaps another, export is refused with an error.
The editor content remains saved; no partial Word file is returned. Restore the
original number of paragraphs before retrying. Line breaks and empty blocks may
also be counted as paragraph changes by the current HTML-to-text conversion.
Matching counts alone do not guarantee structural fidelity: complex documents,
formatting, whitespace, fields and footnotes still require manual inspection.

## Browser-selected system fonts

The book export can optionally receive the selected body and heading system
font family names. Only the names are sent to the server; font files are never
uploaded or embedded. Word needs those fonts installed on the device opening
the file. If they are absent Word may substitute another font. The publisher
profile still determines the remaining typography and page layout; Quran,
Arabic/formula, explicitly Arabic runs and English footnotes keep their special
fonts. This does not guarantee Word pagination matches the browser preview.
For fonts added from a file, the browser extracts the family name locally and
sends only that name. The file is not embedded; the same font must be installed
where Word opens it. If the name cannot be determined, export is stopped instead
of silently replacing the selected font. The font file may be a single TTF, OTF,
WOFF or WOFF2 (web fonts are not necessarily installable in Word). The browser print/PDF action prints the displayed section,
not necessarily the entire book; choose Save as PDF in the print dialog.
