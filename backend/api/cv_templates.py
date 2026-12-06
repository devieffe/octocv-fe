"""DOCX resume template catalogue and renderers."""

from docx import Document
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Mm, Pt, RGBColor


CV_TEMPLATE_CATALOG = [
    {
        "id": "modern",
        "name": "Modern Two-Column",
        "description": "A polished two-column layout with a clear skills sidebar.",
    },
    {
        "id": "compact",
        "name": "Compact Professional",
        "description": "A concise, space-efficient two-column layout.",
    },
    {
        "id": "centered",
        "name": "Centered Sections",
        "description": "A centered profile with clear shaded section bands.",
    },
    {
        "id": "developer",
        "name": "Developer Standard",
        "description": "A straightforward technical resume with prominent skills.",
    },
    {
        "id": "classic",
        "name": "Classic Serif",
        "description": "A traditional single-column resume with refined dividers.",
    },
]
CV_TEMPLATE_IDS = {template["id"] for template in CV_TEMPLATE_CATALOG}

_PRESETS = {
    "modern": {"font": "Arial", "accent": "2878B8", "body": 9.5, "heading": 10.5},
    "compact": {"font": "Arial", "accent": "273746", "body": 8.2, "heading": 9.2},
    "centered": {"font": "Arial", "accent": "59636E", "body": 9.5, "heading": 10},
    "developer": {"font": "Arial", "accent": "215A8E", "body": 9.5, "heading": 10},
    "classic": {"font": "Georgia", "accent": "454545", "body": 9.5, "heading": 10},
}


def _value(value):
    if value is None:
        return ""
    if isinstance(value, dict):
        value = (
            value.get("date") or value.get("value") or value.get("name")
            or value.get("skill") or value.get("info") or value.get("title") or ""
        )
    if isinstance(value, (list, tuple)):
        return ", ".join(filter(None, (_value(item) for item in value)))
    return str(value).strip()


def _items(value):
    if isinstance(value, str):
        return [part.strip() for part in value.split(",") if part.strip()]
    if not isinstance(value, (list, tuple)):
        return []
    return [text for item in value if (text := _value(item))]


def _new_paragraph(container):
    paragraphs = getattr(container, "paragraphs", [])
    if len(paragraphs) == 1 and not paragraphs[0].text:
        return paragraphs[0]
    return container.add_paragraph()


def _format_run(run, preset, *, size=None, bold=False, italic=False, color="20242B"):
    run.font.name = preset["font"]
    run.font.size = Pt(size or preset["body"])
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = RGBColor.from_string(color)
    run_properties = run._element.get_or_add_rPr()
    fonts = run_properties.rFonts
    if fonts is None:
        fonts = OxmlElement("w:rFonts")
        run_properties.insert(0, fonts)
    fonts.set(qn("w:eastAsia"), preset["font"])


def _add_text(container, text, preset, *, size=None, bold=False, italic=False,
              color="20242B", align=None, before=0, after=2):
    paragraph = _new_paragraph(container)
    if align is not None:
        paragraph.alignment = align
    paragraph.paragraph_format.space_before = Pt(before)
    paragraph.paragraph_format.space_after = Pt(after)
    paragraph.paragraph_format.line_spacing = 1.04
    text = _value(text)
    if text:
        _format_run(paragraph.add_run(text), preset, size=size, bold=bold, italic=italic, color=color)
    return paragraph


def _shade_paragraph(paragraph, fill):
    properties = paragraph._p.get_or_add_pPr()
    shading = OxmlElement("w:shd")
    shading.set(qn("w:fill"), fill)
    properties.append(shading)


def _add_rule(paragraph, color, size="6"):
    properties = paragraph._p.get_or_add_pPr()
    borders = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), size)
    bottom.set(qn("w:space"), "3")
    bottom.set(qn("w:color"), color)
    borders.append(bottom)
    properties.append(borders)


def _section_heading(container, label, preset, template_id):
    label = _value(label).upper()
    if not label:
        return
    centered = template_id == "centered"
    paragraph = _add_text(
        container,
        label,
        preset,
        size=preset["heading"],
        bold=True,
        color="FFFFFF" if centered else preset["accent"],
        align=WD_ALIGN_PARAGRAPH.CENTER if centered else None,
        before=8,
        after=4,
    )
    if centered:
        _shade_paragraph(paragraph, "AEB4BA")
    elif template_id in {"compact", "classic"}:
        _add_rule(paragraph, preset["accent"], size="5")


def _add_bullet(container, text, preset, *, compact=False):
    paragraph = container.add_paragraph(style="List Bullet")
    paragraph.paragraph_format.left_indent = Mm(4)
    paragraph.paragraph_format.first_line_indent = Mm(-2.2)
    paragraph.paragraph_format.space_after = Pt(1 if compact else 2)
    paragraph.paragraph_format.line_spacing = 1.02
    _format_run(paragraph.add_run(_value(text)), preset, size=preset["body"])
    return paragraph


def _contact_lines(personal):
    labels = ["address", "phone", "email", "LinkedIn", "GitHub", "personal_website_or_portfolio"]
    return [_value(personal.get(key)) for key in labels if _value(personal.get(key))]


def _configure_document(template_id):
    doc = Document()
    section = doc.sections[0]
    section.page_width = Mm(210)
    section.page_height = Mm(297)
    margin = 12 if template_id == "compact" else 16
    section.top_margin = Mm(margin)
    section.bottom_margin = Mm(margin)
    section.left_margin = Mm(margin)
    section.right_margin = Mm(margin)
    preset = _PRESETS[template_id]
    normal = doc.styles["Normal"]
    normal.font.name = preset["font"]
    normal.font.size = Pt(preset["body"])
    normal.font.color.rgb = RGBColor.from_string("20242B")
    normal.paragraph_format.space_after = Pt(2)
    normal.paragraph_format.line_spacing = 1.04
    return doc, preset


def _remove_table_borders(table):
    borders = OxmlElement("w:tblBorders")
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        element = OxmlElement(f"w:{edge}")
        element.set(qn("w:val"), "nil")
        borders.append(element)
    table._tbl.tblPr.append(borders)


def _set_cell_margins(cell, top=0, start=0, bottom=0, end=0):
    margins = OxmlElement("w:tcMar")
    for edge, value in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = OxmlElement(f"w:{edge}")
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")
        margins.append(node)
    cell._tc.get_or_add_tcPr().append(margins)


def _header(doc, data, preset, template_id, photo_path=None, compact=False):
    personal = data.get("personal") or {}
    name = _value(personal.get("full_name")) or "Resume"
    role = _value(data.get("position") or personal.get("occupation"))
    contact = _contact_lines(personal)

    if photo_path:
        photo_paragraph = doc.add_paragraph()
        photo_paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        photo_paragraph.paragraph_format.space_after = Pt(0)
        photo_paragraph.add_run().add_picture(photo_path, width=Mm(22))

    if template_id in {"modern", "compact"}:
        table = doc.add_table(rows=1, cols=2)
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        table.autofit = False
        table.columns[0].width = Mm(115)
        table.columns[1].width = Mm(59)
        _remove_table_borders(table)
        left, right = table.rows[0].cells
        left.width, right.width = Mm(115), Mm(59)
        for cell in (left, right):
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.TOP
            _set_cell_margins(cell, end=160 if cell is left else 0)
        _add_text(left, name, preset, size=21 if compact else 27, bold=True, after=1)
        _add_text(left, role, preset, size=12 if compact else 16, bold=True,
                  color=preset["accent"], after=3)
        for line in contact:
            _add_text(right, line, preset, size=7.8 if compact else 8.5, after=1)
        if template_id == "compact":
            _add_rule(_new_paragraph(doc), preset["accent"], size="8")
        else:
            _add_text(doc, "", preset, after=0)
        return

    centered = template_id in {"centered", "classic"}
    align = WD_ALIGN_PARAGRAPH.CENTER if centered else WD_ALIGN_PARAGRAPH.LEFT
    name_size = 27 if template_id == "centered" else (21 if template_id == "classic" else 25)
    name_color = "555555" if template_id == "centered" else preset["accent"]
    _add_text(doc, name.upper() if template_id == "classic" else name, preset,
              size=name_size, bold=template_id != "centered", color=name_color,
              align=align, after=1)
    if role:
        _add_text(doc, role, preset, size=12, italic=template_id == "classic",
                  color=preset["accent"], align=align, after=2)
    if contact:
        separator = "   |   " if template_id == "classic" else "  •  "
        _add_text(doc, separator.join(contact), preset, size=8.5,
                  align=align, after=7)
    if template_id == "classic":
        _add_rule(_new_paragraph(doc), preset["accent"], size="8")


def _summary(container, data, preset, template_id):
    summary = _value(data.get("new_profile") or (data.get("personal") or {}).get("profile_or_career_objective"))
    if not summary:
        return
    _section_heading(container, data.get("cv_summary") or "Summary", preset, template_id)
    _add_text(container, summary, preset, after=3)


def _experience(container, data, preset, template_id):
    jobs = data.get("employment_history") or []
    if not jobs:
        return
    _section_heading(container, data.get("cv_experience") or "Experience", preset, template_id)
    compact = template_id == "compact"
    for job in jobs:
        job = job or {}
        position = _value(job.get("position"))
        company = _value(job.get("company"))
        location = _value(job.get("location"))
        date_range = " — ".join(filter(None, (_value(job.get("start_date")), _value(job.get("end_date")))))
        title_line = " | ".join(filter(None, (company, location))) if compact or template_id == "modern" else position
        subtitle = position if compact or template_id == "modern" else " | ".join(filter(None, (company, location)))
        _add_text(container, title_line, preset, bold=True, before=3, after=1)
        if subtitle:
            _add_text(container, subtitle, preset, italic=template_id == "classic", after=1)
        if date_range:
            _add_text(container, date_range, preset, size=preset["body"] - 0.5,
                      color="69717A", after=2)
        for item in _items(job.get("responsibilities")):
            _add_bullet(container, item, preset, compact=compact)


def _projects(container, data, preset, template_id):
    projects = data.get("projects") or []
    if not projects:
        return
    _section_heading(container, data.get("cv_projects") or "Projects", preset, template_id)
    for project in projects:
        project = project or {}
        _add_text(container, project.get("title"), preset, bold=True, before=3, after=1)
        if project.get("description"):
            _add_text(container, project["description"], preset, after=1)
        for feature in _items(project.get("features")):
            _add_bullet(container, feature, preset, compact=template_id == "compact")


def _education(container, data, preset, template_id):
    entries = data.get("education") or []
    if not entries:
        return
    _section_heading(container, data.get("cv_education") or "Education", preset, template_id)
    for entry in entries:
        entry = entry or {}
        _add_text(container, entry.get("institution"), preset, bold=True, before=3, after=1)
        degree = _value(entry.get("degree"))
        location = _value(entry.get("location"))
        date = _value(entry.get("graduation_date"))
        _add_text(container, " | ".join(filter(None, (degree, location, date))), preset,
                  italic=template_id == "classic", after=2)


def _skills(container, data, preset, template_id, *, columns=False):
    skills = _items(data.get("new_skills") or data.get("skills"))
    if not skills:
        return
    _section_heading(container, data.get("cv_skills") or "Skills", preset, template_id)
    if columns:
        table = container.add_table(rows=0, cols=2)
        table.autofit = False
        table.columns[0].width = Mm(84)
        table.columns[1].width = Mm(84)
        _remove_table_borders(table)
        for index, skill in enumerate(skills):
            if index % 2 == 0:
                row = table.add_row()
            _add_bullet(row.cells[index % 2], skill, preset, compact=template_id == "compact")
    else:
        for skill in skills:
            _add_bullet(container, skill, preset, compact=template_id == "compact")


def _certifications(container, data, preset, template_id):
    certifications = _items(data.get("certifications"))
    if certifications:
        _section_heading(container, data.get("cv_certifications") or "Certifications", preset, template_id)
        for item in certifications:
            _add_bullet(container, item, preset, compact=template_id == "compact")


def _languages(container, data, preset, template_id):
    languages = _items(data.get("spoken_languages"))
    if languages:
        _section_heading(container, data.get("cv_languages") or "Languages", preset, template_id)
        _add_text(container, ", ".join(languages), preset, after=2)


def _two_column(doc, data, preset, template_id):
    table = doc.add_table(rows=1, cols=2)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    left_width, right_width = (112, 62) if template_id == "modern" else (120, 54)
    table.columns[0].width = Mm(left_width)
    table.columns[1].width = Mm(right_width)
    _remove_table_borders(table)
    left, right = table.rows[0].cells
    left.width, right.width = Mm(left_width), Mm(right_width)
    left.vertical_alignment = right.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.TOP
    _set_cell_margins(left, end=180)
    _set_cell_margins(right, start=120)
    _summary(left, data, preset, template_id)
    _experience(left, data, preset, template_id)
    _projects(left, data, preset, template_id)
    _skills(right, data, preset, template_id)
    _education(right, data, preset, template_id)
    _certifications(right, data, preset, template_id)
    _languages(right, data, preset, template_id)


def _single_column(doc, data, preset, template_id):
    _summary(doc, data, preset, template_id)
    _skills(doc, data, preset, template_id, columns=template_id in {"centered", "developer"})
    _experience(doc, data, preset, template_id)
    _projects(doc, data, preset, template_id)
    _education(doc, data, preset, template_id)
    _certifications(doc, data, preset, template_id)
    _languages(doc, data, preset, template_id)


def render_cv_template(data, output_path, template_id, photo_path=None):
    """Render the parsed CV using one of the supported visual layouts."""
    if template_id not in CV_TEMPLATE_IDS:
        raise ValueError("Unsupported resume template.")
    doc, preset = _configure_document(template_id)
    _header(doc, data, preset, template_id, photo_path=photo_path)
    if template_id in {"modern", "compact"}:
        _two_column(doc, data, preset, template_id)
    else:
        _single_column(doc, data, preset, template_id)
    doc.save(output_path)
