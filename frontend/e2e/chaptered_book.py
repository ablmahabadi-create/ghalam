"""Write a tiny synthetic two-chapter DOCX fixture to stdout; no real user book is included."""
import io
import sys
import zipfile
from xml.sax.saxutils import escape

chapters = [
    ('Heading1', 'فصل نخست', 'متن نخست کتاب آزمایشی است.', 'بند دوم فصل نخست است.'),
    ('Heading2', 'فصل دوم', 'متن فصل دیگر کتاب آزمایشی است.', 'بند دوم فصل دیگر است.'),
]

body = []
for style, title, first, second in chapters:
    for text, heading_style in ((title, style), (first, None), (second, None)):
        props = f'<w:pPr><w:pStyle w:val="{heading_style}"/></w:pPr>' if heading_style else ''
        body.append(f'<w:p>{props}<w:r><w:t>{escape(text)}</w:t></w:r></w:p>')

files = {
    '[Content_Types].xml': '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>''',
    '_rels/.rels': '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>''',
    'word/document.xml': f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
{''.join(body)}
<w:sectPr/></w:body></w:document>''',
}
output = io.BytesIO()
with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED) as archive:
    for name, text in files.items():
        archive.writestr(name, text.encode('utf-8'))
sys.stdout.buffer.write(output.getvalue())
