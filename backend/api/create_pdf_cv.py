"""Local PDF conversion using the existing Spire.Doc dependency."""


def create_cv_pdf(source_docx, output_pdf):
    """Convert the already-rendered DOCX so both formats use identical CV content."""
    from spire.doc import Document, FileFormat

    document = Document()
    document.LoadFromFile(str(source_docx))
    try:
        document.SaveToFile(str(output_pdf), FileFormat.PDF)
    finally:
        document.Close()
