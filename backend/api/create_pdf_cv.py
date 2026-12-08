"""PDF conversion for a rendered CV.

Spire.Doc preserves the DOCX layout when it is installed. The hosted API does
not include that package, so the same document text is written as a PDF instead.
"""

from docx import Document


def create_cv_pdf(source_docx, output_pdf):
    """Convert the already-rendered DOCX so both formats use the same CV content."""
    try:
        from spire.doc import Document as SpireDocument, FileFormat
    except ImportError:
        _pdf_from_docx(source_docx, output_pdf)
        return

    document = SpireDocument()
    document.LoadFromFile(str(source_docx))
    try:
        document.SaveToFile(str(output_pdf), FileFormat.PDF)
    finally:
        document.Close()


def _pdf_from_docx(source_docx, output_pdf):
    document = Document(str(source_docx))
    lines = [paragraph.text.strip() for paragraph in document.paragraphs if paragraph.text.strip()]
    for table in document.tables:
        for row in table.rows:
            cells = []
            for cell in row.cells:
                text = " ".join(part.strip() for part in cell.text.splitlines() if part.strip())
                if text and text not in cells:
                    cells.append(text)
            if cells:
                lines.append("  ".join(cells))
    _write_text_pdf(lines or ["CV"], output_pdf)


def _encode_winansi(text):
    extra = {
        "€": 128, "‚": 130, "ƒ": 131, "„": 132, "…": 133, "†": 134, "‡": 135,
        "ˆ": 136, "‰": 137, "Š": 138, "‹": 139, "Œ": 140, "Ž": 142, "‘": 145,
        "’": 146, "“": 147, "”": 148, "•": 149, "–": 150, "—": 151, "˜": 152,
        "™": 153, "š": 154, "›": 155, "œ": 156, "ž": 158, "Ÿ": 159,
    }
    encoded = bytearray()
    for char in text:
        code = extra.get(char)
        if code is None and ord(char) < 256:
            code = ord(char)
        encoded.append(code if code is not None else ord("?"))
    return bytes(encoded)


def _escape(text):
    raw = _encode_winansi(text)
    return raw.replace(b"\\", b"\\\\").replace(b"(", b"\\(").replace(b")", b"\\)")


def _wrap(text, width=90):
    words = text.split()
    if not words:
        return [""]
    rows = []
    current = words[0]
    for word in words[1:]:
        if len(current) + 1 + len(word) <= width:
            current = f"{current} {word}"
        else:
            rows.append(current)
            current = word
    rows.append(current)
    return rows


def _write_text_pdf(lines, output_pdf):
    wrapped = []
    for line in lines:
        wrapped.extend(_wrap(line))
        wrapped.append("")

    page_width = 595
    page_height = 842
    margin = 50
    leading = 14
    font_size = 11
    rows_per_page = (page_height - margin * 2) // leading
    pages = [wrapped[index:index + rows_per_page] for index in range(0, len(wrapped), rows_per_page)] or [[""]]

    objects = []

    def add(body):
        objects.append(body)
        return len(objects)

    font_id = add(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>")
    content_ids = []
    for page in pages:
        commands = [f"BT /F1 {font_size} Tf {leading} TL {margin} {page_height - margin} Td"]
        for row in page:
            commands.append(f"({_escape(row).decode('latin-1')}) Tj T*")
        commands.append("ET")
        stream = "\n".join(commands).encode("latin-1")
        content_ids.append(add(b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream"))

    page_ids = []
    pages_id = add(b"")
    for content_id in content_ids:
        page_ids.append(add(
            f"<< /Type /Page /Parent {pages_id} 0 R /MediaBox [0 0 {page_width} {page_height}] "
            f"/Contents {content_id} 0 R /Resources << /Font << /F1 {font_id} 0 R >> >> >>".encode()
        ))
    kids = " ".join(f"{page_id} 0 R" for page_id in page_ids)
    objects[pages_id - 1] = f"<< /Type /Pages /Count {len(page_ids)} /Kids [{kids}] >>".encode()
    catalog_id = add(f"<< /Type /Catalog /Pages {pages_id} 0 R >>".encode())

    output = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for index, body in enumerate(objects, start=1):
        offsets.append(len(output))
        output.extend(f"{index} 0 obj\n".encode())
        output.extend(body)
        output.extend(b"\nendobj\n")
    xref = len(output)
    output.extend(f"xref\n0 {len(objects) + 1}\n".encode())
    output.extend(b"0000000000 65535 f \n")
    for offset in offsets[1:]:
        output.extend(f"{offset:010d} 00000 n \n".encode())
    output.extend(f"trailer\n<< /Size {len(objects) + 1} /Root {catalog_id} 0 R >>\nstartxref\n{xref}\n%%EOF".encode())
    with open(output_pdf, "wb") as handle:
        handle.write(output)
