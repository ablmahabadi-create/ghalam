"""Write a tiny synthetic DOCX fixture to stdout; no real user book is included."""
import io
import sys
import zipfile
from xml.sax.saxutils import escape

first_paragraph = escape(sys.argv[1]) if len(sys.argv) > 1 else 'متن نخست کتاب آزمایشی است.'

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
<w:p><w:r><w:t>{first_paragraph}</w:t></w:r></w:p>
<w:p><w:r><w:t>این بند دوم کتاب آزمایشی است.</w:t></w:r></w:p>
<w:sectPr/></w:body></w:document>''',
}
output = io.BytesIO()
with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED) as archive:
    for name, text in files.items():
        archive.writestr(name, text.encode('utf-8'))
sys.stdout.buffer.write(output.getvalue())
