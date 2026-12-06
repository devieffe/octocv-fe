"""Local text extraction for DOCX and legacy DOC resume files."""

from pathlib import Path

from docx import Document as WordDocument
from docx.opc.constants import RELATIONSHIP_TYPE as RELATIONSHIP


def _extract_docx(file_path):
    document = WordDocument(file_path)
    content = [paragraph.text.strip() for paragraph in document.paragraphs if paragraph.text.strip()]
    for table in document.tables:
        for row in table.rows:
            values = [cell.text.strip().replace('\n', ' ') for cell in row.cells if cell.text.strip()]
            if values:
                content.append(' | '.join(values))
    links = [
        relation.target_ref for relation in document.part.rels.values()
        if relation.reltype == RELATIONSHIP.HYPERLINK and relation.is_external
    ]
    return '\n'.join(content), links


def _extract_legacy_doc(file_path):
    from spire.doc import Document
    from spire.doc.common import DocumentObjectType, Field, FieldType, Paragraph

    document = Document()
    document.LoadFromFile(file_path)
    try:
        text = document.GetText() or ''
        lines = text.splitlines()
        if lines and lines[0].strip().lower().startswith('evaluation warning'):
            text = '\n'.join(lines[1:])
        links = []
        for index in range(document.Sections.Count):
            section = document.Sections.get_Item(index)
            for child_index in range(section.Body.ChildObjects.Count):
                child = section.Body.ChildObjects.get_Item(child_index)
                if child.DocumentObjectType != DocumentObjectType.Paragraph or not isinstance(child, Paragraph):
                    continue
                for item_index in range(child.ChildObjects.Count):
                    item = child.ChildObjects.get_Item(item_index)
                    if item.DocumentObjectType == DocumentObjectType.Field and isinstance(item, Field):
                        if item.Type == FieldType.FieldHyperlink and 'HYPERLINK ' in item.Code:
                            links.append(item.Code.split('HYPERLINK ', 1)[1].strip().strip('"'))
        return text, links
    finally:
        document.Close()


def extract_text_doc(file_doc):
    """Use python-docx for DOCX; retain Spire only for the older binary DOC format."""
    if Path(file_doc).suffix.lower() == '.docx':
        return _extract_docx(file_doc)
    return _extract_legacy_doc(file_doc)
