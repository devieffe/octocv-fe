from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Mm
from docxtpl import DocxTemplate, RichText
from .cv_templates import render_cv_template


def create_new_cv_docx(json_cv, cv_template, new_cv_docx, photo_path=None, template_id=None):
    if template_id:
        render_cv_template(json_cv, new_cv_docx, template_id, photo_path=photo_path)
        return

    new_cv = DocxTemplate(cv_template)

    # create hyperlinks
    rt_email = RichText()
    rt_github = RichText()
    rt_linkedin = RichText()
    rt_site = RichText()
    if json_cv['personal'].get('email'):
        rt_email.add(json_cv['personal']['email'], url_id=new_cv.build_url_id('mailto:' + json_cv['personal']['email']))
        json_cv['rt_email'] = rt_email
    if json_cv['personal'].get('GitHub'):
        rt_github.add('GitHub', url_id=new_cv.build_url_id(json_cv['personal']['GitHub']))
        json_cv['rt_github'] = rt_github
    if json_cv['personal'].get('LinkedIn'):
        rt_linkedin.add('LinkedIn', url_id=new_cv.build_url_id(json_cv['personal']['LinkedIn']))
        json_cv['rt_linkedin'] = rt_linkedin
    if json_cv['personal'].get('personal_website_or_portfolio'):
        rt_site.add(json_cv['personal']['personal_website_or_portfolio'], url_id=new_cv.build_url_id(json_cv['personal']['personal_website_or_portfolio']))
        json_cv['rt_site'] = rt_site

    # render and save new CV
    new_cv.render(json_cv)
    new_cv.save(new_cv_docx)

    if photo_path:
        doc = Document(new_cv_docx)
        if doc.paragraphs:
            photo_para = doc.paragraphs[0].insert_paragraph_before()
        else:
            photo_para = doc.add_paragraph()
        photo_para.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        photo_para.paragraph_format.space_after = Mm(2)
        photo_para.add_run().add_picture(photo_path, width=Mm(28))
        doc.save(new_cv_docx)
