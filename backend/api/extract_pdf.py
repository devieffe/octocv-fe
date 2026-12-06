import PyPDF2


def extract_plain_text_pdf(file_pdf):
    """Extract selectable text and hyperlink annotations without external services."""
    links = []
    with open(file_pdf, 'rb') as pdf_file:
        reader = PyPDF2.PdfReader(pdf_file)
        pages = []
        for page in reader.pages:
            pages.append(page.extract_text() or '')
            for annotation in page.get('/Annots', []) or []:
                try:
                    action = annotation.get_object().get('/A', {})
                    url = action.get('/URI')
                    if url:
                        links.append(str(url))
                except (AttributeError, KeyError, TypeError):
                    continue
    return '\n'.join(pages), links
